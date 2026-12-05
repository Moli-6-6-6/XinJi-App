import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { appUrl } from '@client/src/lib/app-url';

interface Invitation {
  id: string;
  code: string;
  createdAt: string;
}

const formatTime = (date: Date) =>
  date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

const createInvitation = (): Invitation => ({
  id: `${Date.now()}-${Math.random()}`,
  code: Math.floor(100000 + Math.random() * 900000).toString(),
  createdAt: formatTime(new Date()),
});

export default function InvitationPage() {
  const navigate = useNavigate();
  const [invitations, setInvitations] = useState<Invitation[]>([
    {
      id: 'initial-invitation',
      code: '524817',
      createdAt: formatTime(new Date()),
    },
  ]);

  const generateInvitation = () => {
    setInvitations((current) => [createInvitation(), ...current]);
  };

  const copyText = async (text: string) => {
    await navigator.clipboard.writeText(text);
    alert('已复制');
  };

  return (
    <div className="min-h-screen w-full bg-[#f7f5f3]">
      <header className="grid h-14 grid-cols-[2.5rem_1fr_2.5rem] items-center px-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="rounded-full p-2 text-gray-800 transition hover:bg-red-50 hover:text-red-700"
          aria-label="返回"
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
        <h1 className="text-center text-lg font-bold text-black">专属邀请</h1>
        <span />
      </header>

      <main className="mx-auto w-full max-w-lg px-4 pb-10 pt-4">
        <button
          type="button"
          onClick={generateInvitation}
          className="w-full rounded-xl bg-red-800 py-3.5 text-base font-medium text-white shadow-md transition hover:bg-red-900 active:scale-[0.99]"
        >
          生成新邀请码
        </button>

        <div className="mt-6 space-y-4">
          {invitations.map((invitation) => (
            <article
              key={invitation.id}
              className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-gray-400">邀请码</p>
                  <p className="mt-1 font-mono text-3xl font-bold tracking-[0.2em] text-red-800">
                    {invitation.code}
                  </p>
                </div>
                <span className="rounded-full bg-yellow-100 px-3 py-1 text-xs font-medium text-yellow-700">
                  未使用
                </span>
              </div>

              <p className="mt-4 text-xs text-gray-400">生成时间：{invitation.createdAt}</p>

              <div className="mt-5 flex gap-2 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={() => void copyText(invitation.code)}
                  className="flex-1 rounded-lg bg-red-700 px-2 py-2.5 text-xs font-medium text-white transition hover:bg-red-800"
                >
                  复制数字
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(appUrl(`/register?invite=${invitation.code}`))
                  }
                  className="flex-1 rounded-lg bg-red-700 px-2 py-2.5 text-xs font-medium text-white transition hover:bg-red-800"
                >
                  复制链接
                </button>
                <button
                  type="button"
                  className="flex-1 rounded-lg border border-red-200 bg-white px-2 py-2.5 text-xs font-medium text-red-700 transition hover:bg-red-50"
                >
                  生成二维码
                </button>
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
