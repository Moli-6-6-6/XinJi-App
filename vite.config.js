var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
import fs from 'node:fs';
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Trae 保存文件时会生成 .tmpdir / *.tmp 临时文件，Windows 下监听会 EBUSY 崩溃，这里忽略
function shouldIgnoreWatchPath(filePath) {
    var p = String(filePath).replace(/\\/g, '/');
    return (p.includes('/node_modules/') ||
        p.includes('/.git/') ||
        p.includes('/dist/') ||
        p.includes('/.data/') ||
        p.includes('.tmpdir') ||
        /\.(tmp|swp|swx)$/.test(p) ||
        /~$/.test(p));
}
var INVITE_DIR = path.resolve(__dirname, '.data');
var INVITE_FILE = path.join(INVITE_DIR, 'invites.json');
function readInvites() {
    try {
        var raw = fs.readFileSync(INVITE_FILE, 'utf-8');
        var parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    }
    catch (_a) {
        return [];
    }
}
function writeInvites(list) {
    fs.mkdirSync(INVITE_DIR, { recursive: true });
    fs.writeFileSync(INVITE_FILE, JSON.stringify(list, null, 2), 'utf-8');
}
function sendJson(res, status, data) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(data));
}
function readJsonBody(req) {
    return new Promise(function (resolve) {
        var raw = '';
        req.on('data', function (chunk) {
            raw += String(chunk);
            if (raw.length > 1000000)
                raw = raw.slice(0, 1000000);
        });
        req.on('end', function () {
            try {
                var parsed = JSON.parse(raw || '{}');
                resolve(parsed && typeof parsed === 'object' ? parsed : {});
            }
            catch (_a) {
                resolve({});
            }
        });
        req.on('error', function () { return resolve({}); });
    });
}
function createInviteMiddleware() {
    var _this = this;
    return function (req, res, next) {
        var url = new URL(req.url || '/', 'http://localhost');
        var pathname = url.pathname.replace(/\/+$/, '');
        if (pathname !== '/api/invites' && !pathname.startsWith('/api/invites/')) {
            next();
            return;
        }
        var run = function () { return __awaiter(_this, void 0, void 0, function () {
            var items, list, exists, created, i, candidate, record, items, body, code_1, nickname, list, target;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        // 后台列表
                        if (req.method === 'GET' && pathname === '/api/invites') {
                            items = readInvites().sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
                            sendJson(res, 200, { items: items });
                            return [2 /*return*/];
                        }
                        // 后台生成新邀请码
                        if (req.method === 'POST' && pathname === '/api/invites/generate') {
                            list = readInvites();
                            exists = new Set(list.map(function (item) { return item.code; }));
                            created = '';
                            for (i = 0; i < 100; i += 1) {
                                candidate = String(Math.floor(100000 + Math.random() * 900000));
                                if (!exists.has(candidate)) {
                                    created = candidate;
                                    break;
                                }
                            }
                            if (!created) {
                                sendJson(res, 500, { message: '生成失败，请重试' });
                                return [2 /*return*/];
                            }
                            record = {
                                code: created,
                                status: 'unused',
                                createdAt: new Date().toISOString(),
                            };
                            items = __spreadArray([record], list, true);
                            writeInvites(items);
                            sendJson(res, 200, { code: created, items: items });
                            return [2 /*return*/];
                        }
                        if (!(req.method === 'POST' && pathname === '/api/invites/consume')) return [3 /*break*/, 2];
                        return [4 /*yield*/, readJsonBody(req)];
                    case 1:
                        body = _a.sent();
                        code_1 = String(body.code || '').trim();
                        nickname = String(body.nickname || '').trim();
                        list = readInvites();
                        target = list.find(function (item) { return String(item.code) === code_1; });
                        if (!target) {
                            sendJson(res, 404, { message: '邀请码不存在，请向管理员获取' });
                            return [2 /*return*/];
                        }
                        if (target.status !== 'unused') {
                            sendJson(res, 409, { message: '该邀请码已被使用' });
                            return [2 /*return*/];
                        }
                        target.status = 'used';
                        target.usedAt = new Date().toISOString();
                        target.usedBy = nickname || '未知用户';
                        writeInvites(list);
                        sendJson(res, 200, { ok: true });
                        return [2 /*return*/];
                    case 2:
                        sendJson(res, 404, { message: '接口不存在' });
                        return [2 /*return*/];
                }
            });
        }); };
        run().catch(function (error) {
            var message = error instanceof Error ? error.message : '服务器错误';
            try {
                sendJson(res, 500, { message: message });
            }
            catch (_a) {
                // ignore
            }
        });
    };
}
function inviteApiPlugin() {
    var middleware = createInviteMiddleware();
    return {
        name: 'invite-api',
        configureServer: function (server) {
            server.middlewares.use(middleware);
        },
        configurePreviewServer: function (server) {
            server.middlewares.use(middleware);
        },
    };
}
export default defineConfig({
    plugins: [react(), inviteApiPlugin()],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, 'src'),
            '@client/src': path.resolve(__dirname, 'src'),
            '@shared': path.resolve(__dirname, 'src/shared'),
        },
    },
    server: {
        host: true,
        port: 5173,
        watch: {
            ignored: shouldIgnoreWatchPath,
        },
    },
});
