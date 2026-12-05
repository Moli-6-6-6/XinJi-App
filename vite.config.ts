import fs from 'node:fs';
import path from 'path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Trae 保存文件时会生成 .tmpdir / *.tmp 临时文件，Windows 下监听会 EBUSY 崩溃，这里忽略
function shouldIgnoreWatchPath(filePath: string): boolean {
  const p = String(filePath).replace(/\\/g, '/');
  return (
    p.includes('/node_modules/') ||
    p.includes('/.git/') ||
    p.includes('/dist/') ||
    p.includes('/.data/') ||
    p.includes('.tmpdir') ||
    /\.(tmp|swp|swx)$/.test(p) ||
    /~$/.test(p)
  );
}

// ============ 邀请码服务：数据存在这台电脑上，手机/电脑共用 ============
interface InviteRecord {
  code: string;
  status: 'unused' | 'used';
  createdAt: string;
  usedAt?: string;
  usedBy?: string;
}

const INVITE_DIR = path.resolve(__dirname, '.data');
const INVITE_FILE = path.join(INVITE_DIR, 'invites.json');

function readInvites(): InviteRecord[] {
  try {
    const raw = fs.readFileSync(INVITE_FILE, 'utf-8');
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as InviteRecord[]) : [];
  } catch {
    return [];
  }
}

function writeInvites(list: InviteRecord[]): void {
  fs.mkdirSync(INVITE_DIR, { recursive: true });
  fs.writeFileSync(INVITE_FILE, JSON.stringify(list, null, 2), 'utf-8');
}

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk: unknown) => {
      raw += String(chunk);
      if (raw.length > 1000000) raw = raw.slice(0, 1000000);
    });
    req.on('end', () => {
      try {
        const parsed: unknown = JSON.parse(raw || '{}');
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function createInviteMiddleware() {
  return (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void): void => {
    const url = new URL(req.url || '/', 'http://localhost');
    const pathname = url.pathname.replace(/\/+$/, '');
    if (pathname !== '/api/invites' && !pathname.startsWith('/api/invites/')) {
      next();
      return;
    }

    const run = async (): Promise<void> => {
      // 后台列表
      if (req.method === 'GET' && pathname === '/api/invites') {
        const items = readInvites().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        sendJson(res, 200, { items });
        return;
      }

      // 后台生成新邀请码
      if (req.method === 'POST' && pathname === '/api/invites/generate') {
        const list = readInvites();
        const exists = new Set(list.map((item) => item.code));
        let created = '';
        for (let i = 0; i < 100; i += 1) {
          const candidate = String(Math.floor(100000 + Math.random() * 900000));
          if (!exists.has(candidate)) {
            created = candidate;
            break;
          }
        }
        if (!created) {
          sendJson(res, 500, { message: '生成失败，请重试' });
          return;
        }
        const record: InviteRecord = {
          code: created,
          status: 'unused',
          createdAt: new Date().toISOString(),
        };
        const items = [record, ...list];
        writeInvites(items);
        sendJson(res, 200, { code: created, items });
        return;
      }

      // 注册时核销：必须是后台生成过、且没被用过的码
      if (req.method === 'POST' && pathname === '/api/invites/consume') {
        const body = await readJsonBody(req);
        const code = String(body.code || '').trim();
        const nickname = String(body.nickname || '').trim();
        const list = readInvites();
        const target = list.find((item) => String(item.code) === code);
        if (!target) {
          sendJson(res, 404, { message: '邀请码不存在，请向管理员获取' });
          return;
        }
        if (target.status !== 'unused') {
          sendJson(res, 409, { message: '该邀请码已被使用' });
          return;
        }
        target.status = 'used';
        target.usedAt = new Date().toISOString();
        target.usedBy = nickname || '未知用户';
        writeInvites(list);
        sendJson(res, 200, { ok: true });
        return;
      }

      sendJson(res, 404, { message: '接口不存在' });
    };

    run().catch((error: unknown) => {
      const message = error instanceof Error ? error.message : '服务器错误';
      try {
        sendJson(res, 500, { message });
      } catch {
        // ignore
      }
    });
  };
}

function inviteApiPlugin(): Plugin {
  const middleware = createInviteMiddleware();
  return {
    name: 'invite-api',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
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
