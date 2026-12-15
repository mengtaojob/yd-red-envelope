// SPDX-License-Identifier: MIT
pragma solidity 0.8.21;
import "./YdRedEnvelope.sol";

// 仅用于本地测试。默认拒收，开启回调后检查跨红包重入失败的具体原因。
contract TestReceiver {
    YdRedEnvelope private target;
    bool private callback;
    bytes4 public reason;
    function take(YdRedEnvelope app, bool enabled) external {
        target = app;
        callback = enabled;
        app.grab(1);
    }
    receive() external payable {
        require(callback);
        try target.grab(2) {} catch (bytes memory data) { reason = bytes4(data); }
    }
}
