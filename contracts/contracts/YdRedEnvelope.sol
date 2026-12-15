// SPDX-License-Identifier: MIT
pragma solidity 0.8.21;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @notice 一次部署可管理多个独立红包。仅供测试网学习。
contract YdRedEnvelope is ReentrancyGuard {
    enum Status { Active, Empty, Expired, Refunded }
    struct Envelope {
        address sender;
        bool equalSplit;
        uint256 deadline;
        uint256 amount;
        uint256 remaining;
        uint256 count;
        uint256 left;
        uint256 refunded;
        uint256 createdBlock;
    }
    struct Claim {
        address account;
        uint256 amount;
        uint256 time;
        uint256 height;
    }

    uint256 public total;
    mapping(uint256 => Envelope) private envelopes;
    // 金额必为正，所以 0 可以安全表示未领。第二层索引从 1 开始。
    mapping(uint256 => mapping(address => uint256)) private positions;
    mapping(uint256 => Claim[]) private records;
    mapping(address => uint256[]) private sent;
    mapping(address => uint256[]) private received;

    event Created(uint256 indexed id, address indexed sender, uint256 amount, uint256 count, bool equalSplit, uint256 deadline);
    event Grabbed(uint256 indexed id, address indexed account, uint256 amount, uint256 time);
    event Refunded(uint256 indexed id, address indexed recipient, uint256 amount);

    error InvalidCount();
    error InsufficientAmount();
    error InvalidDeadline();
    error Missing();
    error Expired();
    error SoldOut();
    error AlreadyGrabbed();
    error Unauthorized();
    error TooEarly();
    error InvalidRecipient();
    error TransferFailed();

    /// @dev 每次调用单独充值，不依赖合约全局余额。
    function createRedEnvelope(uint256 envelopeCount, bool equalSplit, uint256 deadline)
        external payable nonReentrant returns (uint256 id)
    {
        if (envelopeCount == 0) revert InvalidCount();
        if (msg.value < envelopeCount) revert InsufficientAmount();
        if (deadline <= block.timestamp) revert InvalidDeadline();
        id = ++total;
        envelopes[id] = Envelope(msg.sender, equalSplit, deadline, msg.value, msg.value,
            envelopeCount, envelopeCount, 0, block.number);
        sent[msg.sender].push(id);
        emit Created(id, msg.sender, msg.value, envelopeCount, equalSplit, deadline);
    }

    function _get(uint256 id) private view returns (Envelope storage e) {
        e = envelopes[id];
        if (e.sender == address(0)) revert Missing();
    }

    /// @notice 退款后保留未领取份数，方便还原实际领取人数。
    function detail(uint256 id) external view returns (Envelope memory data, Status status) {
        data = _get(id);
        if (data.refunded != 0) status = Status.Refunded;
        else if (data.left == 0) status = Status.Empty;
        else if (block.timestamp >= data.deadline) status = Status.Expired;
        else status = Status.Active;
    }

    function _share(Envelope storage e, uint256 id) private view returns (uint256) {
        // 尾包拿走全部余数。等额时固定使用初始金额和份数。
        if (e.left == 1) return e.remaining;
        if (e.equalSplit) return e.amount / e.count;

        // 先给后续每人留 1 wei，再限制为二倍均值。此处 left 至少为 2。
        uint256 cap = e.remaining - (e.left - 1);
        uint256 twice = (e.remaining / e.left) * 2;
        if (cap > twice) cap = twice;
        // 伪随机可预测、可操纵，合约调用方也能选择回滚。仅供测试网演示！
        uint256 seed = uint256(keccak256(abi.encode(block.prevrandao, block.timestamp, msg.sender, id, e.left)));
        return 1 + seed % cap;
    }

    /// @dev 先检查，再扣减并记账，最后调用外部收款人。转账失败整笔回滚。
    function grab(uint256 id) external nonReentrant {
        Envelope storage e = _get(id);
        if (block.timestamp >= e.deadline) revert Expired();
        if (e.left == 0) revert SoldOut();
        if (positions[id][msg.sender] != 0) revert AlreadyGrabbed();
        uint256 value = _share(e, id);
        e.remaining -= value;
        --e.left;
        records[id].push(Claim(msg.sender, value, block.timestamp, block.number));
        positions[id][msg.sender] = records[id].length;
        received[msg.sender].push(id);
        emit Grabbed(id, msg.sender, value, block.timestamp);
        _pay(payable(msg.sender), value);
    }

    /// @notice 到达截止秒即可退款。清零余额同时阻止再次退款。
    function refundExpired(uint256 id, address payable recipient) external nonReentrant {
        Envelope storage e = _get(id);
        if (msg.sender != e.sender) revert Unauthorized();
        if (block.timestamp < e.deadline) revert TooEarly();
        if (e.remaining == 0) revert SoldOut();
        if (recipient == address(0) || recipient == address(this)) revert InvalidRecipient();
        e.refunded = e.remaining;
        e.remaining = 0;
        emit Refunded(id, recipient, e.refunded);
        _pay(recipient, e.refunded);
    }

    function _pay(address payable recipient, uint256 value) private {
        (bool ok,) = recipient.call{value: value}("");
        if (!ok) revert TransferFailed();
    }

    /// @notice 未领取时返回全零记录。
    function claimOf(uint256 id, address account) external view returns (Claim memory result) {
        uint256 pos = positions[id][account];
        if (pos != 0) result = records[id][pos - 1];
    }

    /// @dev 倒序分页，限制单次返回量。偏移从 0 开始。
    function _size(uint256 length, uint256 offset) private pure returns (uint256) {
        if (offset >= length) return 0;
        return length - offset > 10 ? 10 : length - offset;
    }

    function claims(uint256 id, uint256 offset) external view returns (Claim[] memory page) {
        uint256 n = records[id].length;
        page = new Claim[](_size(n, offset));
        for (uint256 i; i < page.length; ++i) page[i] = records[id][n - offset - i - 1];
    }

    function history(address account, bool outgoing, uint256 offset)
        external view returns (uint256[] memory ids, uint256 length)
    {
        uint256[] storage list = outgoing ? sent[account] : received[account];
        length = list.length;
        ids = new uint256[](_size(length, offset));
        for (uint256 i; i < ids.length; ++i) ids[i] = list[length - offset - i - 1];
    }
}
