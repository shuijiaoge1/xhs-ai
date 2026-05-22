import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function Onboarding({ onDismiss }) {
  const navigate = useNavigate();

  return (
    <div className="bg-white rounded-xl border-2 border-xhs/20 shadow-lg p-4 md:p-6 mb-6">
      <div className="flex items-center justify-between mb-3 md:mb-4">
        <h3 className="font-bold text-base md:text-lg">🎉 欢迎使用灵墨AI创作平台！</h3>
        <button onClick={onDismiss} className="text-gray-300 hover:text-gray-500">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
      <p className="text-sm text-gray-500 mb-5">三步上手，轻松打造爆款笔记 👇</p>

      <div className="grid md:grid-cols-3 gap-4 mb-5">
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-4 text-center cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => navigate('/persona')}>
          <div className="text-3xl mb-2">①</div>
          <div className="font-semibold text-sm mb-1">设置品牌人设</div>
          <div className="text-xs text-gray-500">告诉AI你是谁、做什么赛道、用什么语气，每次生成自动带上你的风格</div>
        </div>
        <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-xl p-4 text-center cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => navigate('/editor')}>
          <div className="text-3xl mb-2">②</div>
          <div className="font-semibold text-sm mb-1">开始AI创作</div>
          <div className="text-xs text-gray-500">输入主题选风格，AI一键生成爆款笔记，还能优化标题、改写、审核</div>
        </div>
        <div className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-xl p-4 text-center cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => navigate('/calendar')}>
          <div className="text-3xl mb-2">③</div>
          <div className="font-semibold text-sm mb-1">排期定时发布</div>
          <div className="text-xs text-gray-500">把创作好的内容排到日历，到时间自动提醒你发布</div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
          <input type="checkbox" onChange={(e) => { if (e.target.checked) onDismiss(true); }} className="rounded" />
          不再显示引导
        </label>
        <button onClick={() => navigate('/editor')} className="btn-primary text-sm">
          开始创作 →
        </button>
      </div>
    </div>
  );
}
