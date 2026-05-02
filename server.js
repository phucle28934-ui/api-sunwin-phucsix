const WebSocket = require('ws');
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
const PORT = process.env.PORT || 3000;

let apiData = {
    "Phien": null,
    "Xuc_xac_1": null,
    "Xuc_xac_2": null,
    "Xuc_xac_3": null,
    "Tong": null,
    "Ket_qua": "",
    "server_time": new Date().toISOString()
};

let history = [];
let currentSessionId = null;
let ws = null;
let pingInterval = null;

const WS_URL = "wss://websocket.azhkthg1.net/websocket?token=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJhbW91bnQiOjAsInVzZXJuYW1lIjoiU0NfYXBpc3Vud2luMTIzIn0.hgrRbSV6vnBwJMg9ZFtbx3rRu9mX_hZMZ_m5gMNhkw0";

const initialMessages = [
    [1, "MiniGame", "GM_test", "WangLin", {
        "info": JSON.stringify({
            "ipAddress": "113.185.45.88",
            "wsToken": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJnZW5kZXIiOjAsImNhblZpZXdTdGF0IjpmYWxzZSwiZGlzcGxheU5hbWUiOiJwbGFtYW1hIiwiYm90IjowLCJpc01lcmNoYW50IjpmYWxzZSwidmVyaWZpZWRCYW5rQWNjb3VudCI6ZmFsc2UsInBsYXlFdmVudExvYmJ5IjpmYWxzZSwiY3VzdG9tZXJJZCI6MzMxNDgxMTYyLCJhZmZJZCI6IkdFTVdJTiIsImJhbm5lZCI6ZmFsc2UsImJyYW5kIjoiZ2VtIiwidGltZXN0YW1wIjoxNzY2NDc0NzgwMDA2LCJsb2NrR2FtZXMiOltdLCJhbW91bnQiOjAsImxvY2tDaGF0IjpmYWxzZSwicGhvbmVWZXJpZmllZCI6ZmFsc2UsImlwQWRkcmVzcyI6IjExMy4xODUuNDUuODgiLCJtdXRlIjpmYWxzZSwiYXZhdGFyIjoiaHR0cHM6Ly9pbWFnZXMuc3dpbnNob3AubmV0L2ltYWdlcy9hdmF0YXIvYXZhdGFyXzE4LnBuZyIsInBsYXRmb3JtSWQiOjUsInVzZXJJZCI6IjZhOGI0ZDM4LTFlYzEtNDUxYi1hYTA1LWYyZDkwYWFhNGM1MCIsInJlZ1RpbWUiOjE3NjY0NzQ3NTEzOTEsInBob25lIjoiIiwiZGVwb3NpdCI6ZmFsc2UsInVzZXJuYW1lIjoiR01fdGVzdCJ9",
            "signature": "66772A1641AA8B18BD99207CE448EA00ECA6D8A4D457C1FF13AB092C22C8DECF"
        })
    }],
    [6, "MiniGame", "taixiuPlugin", { cmd: 1005 }],
    [6, "MiniGame", "lobbyPlugin", { cmd: 10001 }]
];

function connectWS() {
    if (ws) { ws.removeAllListeners(); ws.close(); }

    ws = new WebSocket(WS_URL, {
        headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Origin": "https://play.sun.win"
        }
    });

    ws.on('open', () => {
        console.log('[✅] Connected to Sun.Win');
        initialMessages.forEach((msg, i) => {
            setTimeout(() => {
                if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
            }, i * 600);
        });

        clearInterval(pingInterval);
        pingInterval = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) ws.ping();
        }, 15000);
    });

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            if (!Array.isArray(data) || typeof data[1] !== 'object') return;

            const { cmd, sid, d1, d2, d3, gBB } = data[1];

            if (cmd === 1008 && sid) currentSessionId = sid;

            if (cmd === 1003 && gBB && d1 && d2 && d3) {
                const total = d1 + d2 + d3;
                const result = (total > 10) ? "Tài" : "Xỉu";

                apiData = {
                    "Phien": currentSessionId,
                    "Xuc_xac_1": d1,
                    "Xuc_xac_2": d2,
                    "Xuc_xac_3": d3,
                    "Tong": total,
                    "Ket_qua": result,
                    "server_time": new Date().toISOString(),
                    "update_count": (apiData.update_count || 0) + 1
                };
                
                // Lưu lịch sử
                history.push({
                    "phien": currentSessionId,
                    "xuc_xac_1": d1,
                    "xuc_xac_2": d2,
                    "xuc_xac_3": d3,
                    "tong": total,
                    "ket_qua": result
                });
                if (history.length > 15) history.shift();
                
                console.log(`#${currentSessionId} | [${d1},${d2},${d3}] = ${total} | ${result}`);
                currentSessionId = null;
            }
        } catch (e) {}
    });

    ws.on('close', () => {
        console.log('[🔌] Reconnecting...');
        clearInterval(pingInterval);
        setTimeout(connectWS, 3000);
    });

    ws.on('error', (err) => {
        console.error('[❌]', err.message);
        ws.close();
    });
}

// Endpoint chính
app.get('/api/sunwin', (req, res) => {
    res.json(apiData);
});

// Endpoint lịch sử
app.get('/api/sunwin/history', (req, res) => {
    res.json({
        "current": apiData,
        "lich_su_phien": history
    });
});

// Trang chủ
app.get('/', (req, res) => {
    res.json({
        "api": "/api/sunwin",
        "history": "/api/sunwin/history",
        "status": ws && ws.readyState === WebSocket.OPEN ? "connected" : "disconnected"
    });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server port ${PORT}`);
    connectWS();
});            const data = JSON.parse(message);
            if (!Array.isArray(data) || typeof data[1] !== 'object') return;

            const { cmd, sid, d1, d2, d3, gBB } = data[1];

            if (cmd === 1008 && sid) currentSessionId = sid;

            if (cmd === 1003 && gBB && d1 && d2 && d3) {
                const total = d1 + d2 + d3;
                const result = (total > 10) ? "Tài" : "Xỉu";

                apiData = {
                    "Phien": currentSessionId,
                    "Xuc_xac_1": d1,
                    "Xuc_xac_2": d2,
                    "Xuc_xac_3": d3,
                    "Tong": total,
                    "Ket_qua": result,
                    "server_time": new Date().toISOString(),
                    "update_count": (apiData.update_count || 0) + 1
                };
                
                // Lưu lịch sử 15 phiên
                history.push({
                    "phien": currentSessionId,
                    "xuc_xac_1": d1,
                    "xuc_xac_2": d2,
                    "xuc_xac_3": d3,
                    "tong": total,
                    "ket_qua": result
                });
                if (history.length > 15) history.shift();
                
                console.log(`#${currentSessionId} | [${d1},${d2},${d3}] = ${total} | ${result}`);
                currentSessionId = null;
            }
        } catch (e) {}
    });

    ws.on('close', () => {
        console.log('[🔌] Reconnecting...');
        clearInterval(pingInterval);
        setTimeout(connectWS, 3000);
    });

    ws.on('error', (err) => {
        console.error('[❌]', err.message);
        ws.close();
    });
}

app.get('/api/sunwin', (req, res) => {
    res.json(apiData);
});

app.get('/api/sunwin/history', (req, res) => {
    res.json({
        "current": apiData,
        "lich_su_phien": history
    });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server port ${PORT}`);
    connectWS();
});
