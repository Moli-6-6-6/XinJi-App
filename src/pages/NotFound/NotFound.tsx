import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Home } from 'lucide-react';

const NotFound: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="w-full h-full bg-background flex flex-col items-center justify-center px-8">
      <div
        className="font-display font-bold leading-none"
        style={{ fontSize: '80px', color: 'hsl(0, 0%, 35%)' }}
      >
        404
      </div>
      <div className="text-foreground text-base mt-4 mb-2">页面走丢了</div>
      <div className="text-muted-foreground text-sm mb-8 text-center">
        你访问的页面不存在或已被移除
      </div>
      <button
        onClick={() => navigate('/')}
        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-white text-sm font-medium btn-primary-gradient active:scale-95 transition-transform"
      >
        <Home className="w-4 h-4" />
        返回首页
      </button>
    </div>
  );
};

export default NotFound;
