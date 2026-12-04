// ==UserScript==
// @name         [xjjd] 小鸡舰队出击 - 修复 Chrome 左侧限时活动不显示
// @namespace    https://github.com/liangmang-ai/scripts
// @version      3.0.0
// @description  串行保序分发游戏 WebSocket Blob 大帧，修复 Chrome 高版本因异步转码乱序导致的限时活动丢失问题（零长等、全设备通用）
// @match        https://www.wanyiwan.top/game/xjjdcj*
// @match        https://www.wanyiwan.top/gameIframe*
// @downloadURL  https://raw.githubusercontent.com/liangmang-ai/scripts/main/userscripts/xjjd/xjjd-activity-fix.user.js
// @updateURL    https://raw.githubusercontent.com/liangmang-ai/scripts/main/userscripts/xjjd/xjjd-activity-fix.user.js
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const TARGET_WS_RE = /52playgame\.com/i;
  const BIG_FRAME_BYTES = 8000;   // 大于 8KB 的二进制帧视为大包（如 360KB/110KB 登录包）
  const BIG_FRAME_GAP_MS = 120;   // 大包后留出 120ms 给容器完成 Blob 异步转码，防止小包超车乱序
  const SMALL_FRAME_GAP_MS = 2;   // 建连初期小帧微间隔保序
  const INIT_WINDOW_MS = 15000;   // 建连 15 秒后进入常规直通（仅大包保序）
  const TAG = '[xjjd 活动修复 v3]';

  const OrigWS = window.WebSocket;
  if (typeof OrigWS !== 'function') return;

  function PatchedWebSocket(url, protocols) {
    const ws = protocols !== undefined ? new OrigWS(url, protocols) : new OrigWS(url);

    if (typeof url === 'string' && TARGET_WS_RE.test(url)) {
      const listeners = new Set();
      let onmsgHandler = null;
      let openTime = 0;

      const origAdd = ws.addEventListener.bind(ws);
      const origRemove = ws.removeEventListener.bind(ws);

      origAdd('open', () => {
        openTime = performance.now();
        console.info(TAG, '已接管游戏 WebSocket 保序队列:', url);
      });

      ws.addEventListener = function (type, fn, opts) {
        if (type === 'message' && typeof fn === 'function') {
          listeners.add(fn);
          return;
        }
        return origAdd(type, fn, opts);
      };

      ws.removeEventListener = function (type, fn, opts) {
        if (type === 'message') {
          listeners.delete(fn);
          return;
        }
        return origRemove(type, fn, opts);
      };

      Object.defineProperty(ws, 'onmessage', {
        get() {
          return onmsgHandler;
        },
        set(fn) {
          onmsgHandler = typeof fn === 'function' ? fn : null;
        },
        configurable: true,
      });

      const queue = [];
      let draining = false;

      const drain = () => {
        if (draining) return;
        draining = true;

        const step = () => {
          if (queue.length === 0) {
            draining = false;
            return;
          }
          const ev = queue.shift();
          const len = ev.data?.byteLength ?? ev.data?.size ?? ev.data?.length ?? 0;

          if (onmsgHandler) {
            try {
              onmsgHandler.call(ws, ev);
            } catch (e) {
              console.error(TAG, e);
            }
          }
          for (const fn of listeners) {
            try {
              fn.call(ws, ev);
            } catch (e) {
              console.error(TAG, e);
            }
          }

          if (len > BIG_FRAME_BYTES) {
            setTimeout(step, BIG_FRAME_GAP_MS);
          } else if (openTime && performance.now() - openTime < INIT_WINDOW_MS) {
            setTimeout(step, SMALL_FRAME_GAP_MS);
          } else {
            step();
          }
        };

        step();
      };

      origAdd('message', (ev) => {
        queue.push(ev);
        drain();
      });
    }

    return ws;
  }

  PatchedWebSocket.prototype = OrigWS.prototype;
  PatchedWebSocket.CONNECTING = OrigWS.CONNECTING;
  PatchedWebSocket.OPEN = OrigWS.OPEN;
  PatchedWebSocket.CLOSING = OrigWS.CLOSING;
  PatchedWebSocket.CLOSED = OrigWS.CLOSED;

  window.WebSocket = PatchedWebSocket;
})();
