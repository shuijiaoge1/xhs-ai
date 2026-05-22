import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { api } from '../api';
import RegistrationModal from '../components/RegistrationModal';

const PLANS = [
  {
    id: 'free', name: '免费版', price: '0', period: '', desc: '体验AI创作',
    features: ['每日1次AI生成（用完每天送1次）', '基础推荐风格', '历史记录保存7天'],
    highlight: false,
  },
  {
    id: 'pro', name: '专业版', price: '29', period: '/月', desc: '最受欢迎',
    features: ['无限AI生成次数', '全部5种内容风格', '标题优化', '标签生成', '大纲扩写', '历史记录永久保存', '优先使用新功能'],
    highlight: true,
  },
  {
    id: 'enterprise', name: '企业版', price: '99', period: '/月', desc: '适合企业',
    features: ['专业版全部功能', '专属客户经理', '定制化需求对接', '优先响应通道', '合同与发票支持'],
    highlight: false,
    contactUs: true,
  },
];

function ManualPayModal({ plan, amount, onClose }) {
  const [alipayQr, setAlipayQr] = useState('');
  const [tradeNo, setTradeNo] = useState('');
  const [step, setStep] = useState(1); // 1=扫码 2=输交易号
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    api.getAlipayQrUrl().then(d => setAlipayQr(d.url)).catch(() => {});
  }, []);

  const handleSubmit = async () => {
    if (!tradeNo.trim() || tradeNo.trim().length < 8) {
      setError('请输入有效的支付宝交易号');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api.subscribeManual({ plan: plan.id, tradeNo: tradeNo.trim() });
      setDone(true);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  const isMobile = /Mobi|Android/i.test(navigator.userAgent);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-2xl p-8 max-w-sm w-full mx-4 text-center" onClick={e => e.stopPropagation()}>
        {done ? (
          <>
            <h3 className="font-bold text-lg mb-2">提交成功</h3>
            <p className="text-gray-500 text-sm mb-4">支付信息已提交，请等待管理员审核激活，通常24小时内完成。</p>
            <button onClick={onClose} className="px-6 py-2 bg-xhs text-white rounded-lg text-sm">知道了</button>
          </>
        ) : step === 2 ? (
          <>
            <h3 className="font-bold text-lg mb-1">输入支付宝交易号</h3>
            <p className="text-gray-400 text-xs mb-4">付款成功后，在支付宝账单详情中可查看交易号</p>
            <input
              type="text"
              value={tradeNo}
              onChange={e => { setTradeNo(e.target.value); setError(''); }}
              placeholder="请输入支付宝交易号"
              className="w-full border rounded-lg px-3 py-2 text-sm mb-2 focus:outline-none focus:ring-2 focus:ring-xhs"
            />
            {error && <p className="text-red-500 text-xs mb-2">{error}</p>}
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="w-full py-2.5 bg-xhs text-white rounded-lg font-medium text-sm mb-2 hover:bg-xhs-dark disabled:opacity-50"
            >
              {loading ? '提交中...' : '提交审核'}
            </button>
            <button onClick={() => { setStep(1); setError(''); }} className="text-xs text-gray-400 underline">返回上一步</button>
          </>
        ) : (
          <>
            <h3 className="font-bold text-lg mb-1">支付宝扫码支付</h3>
            <p className="text-gray-500 text-sm mb-3">{plan.name} · ¥{amount}/月</p>
            {alipayQr && <img src={alipayQr} alt="支付宝收款码" className="mx-auto mb-3 border rounded-lg" width="200" height="200" />}
            {isMobile && alipayQr && (
              <a href={alipayQr} className="block w-full py-2.5 bg-blue-500 text-white rounded-lg font-medium text-sm mb-2">打开支付宝付款</a>
            )}
            <p className="text-xs text-gray-400 mb-2">请使用支付宝扫一扫付款</p>
            <div className="border-t pt-3 mt-2">
              <p className="text-xs text-gray-500 mb-2">付款完成后，请复制支付宝交易号</p>
              <button onClick={() => setStep(2)} className="w-full py-2.5 bg-xhs text-white rounded-lg font-medium text-sm hover:bg-xhs-dark">
                已付款，提交交易号
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function Pricing() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState('');
  const [msg, setMsg] = useState('');
  const [payModal, setPayModal] = useState(null);
  const [showReg, setShowReg] = useState(false);

  // Guest guard: must register before subscribing
  if (user?.isGuest) {
    return (
      <div className="max-w-md mx-auto text-center py-12">
        <div className="text-5xl mb-4">🔒</div>
        <h2 className="text-xl font-bold mb-2">请先注册账号</h2>
        <p className="text-gray-500 mb-6">
          注册后数据永久保存，充值后才能确保不会丢失会员权益
        </p>
        <button onClick={() => setShowReg(true)} className="btn-primary">
          免费注册 · 送3次使用
        </button>
        {showReg && <RegistrationModal onClose={() => { setShowReg(false); navigate('/'); }} />}
      </div>
    );
  }

  const handleSubscribe = (planId) => {
    if (planId === 'free') return;
    const plan = PLANS.find(p => p.id === planId);
    setPayModal({ plan, amount: parseInt(plan.price) });
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold mb-2">选择适合你的方案</h2>
        <p className="text-gray-500">专业版29元/月，一杯奶茶钱，无限AI创作</p>
      </div>

      {msg && (
        <div className={`text-center mb-6 px-4 py-3 rounded-lg text-sm ${msg.includes('成功') ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
          {msg}
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-6">
        {PLANS.map(plan => (
          <div
            key={plan.id}
            className={`card relative ${plan.highlight ? 'ring-2 ring-xhs shadow-lg scale-[1.02]' : ''}`}
          >
            {plan.highlight && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-xhs text-white text-xs px-4 py-1 rounded-full font-medium">
                {plan.desc}
              </div>
            )}
            <div className="text-center mb-4 mt-2">
              <h3 className="text-lg font-semibold">{plan.name}</h3>
              <div className="mt-3 mb-1">
                <span className="text-3xl font-bold">¥{plan.price}</span>
                <span className="text-gray-400 text-sm">{plan.period}</span>
              </div>
            </div>
            <ul className="space-y-2 mb-6">
              {plan.features.map((f, i) => (
                <li key={i} className="flex items-center gap-2 text-sm text-gray-600">
                  <svg className="w-4 h-4 text-green-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  {f}
                </li>
              ))}
            </ul>
            <button
              onClick={() => plan.contactUs ? navigator.clipboard.writeText('support@lingmoai.com').then(() => alert('客服邮箱已复制：support@lingmoai.com')).catch(() => window.location.href = 'mailto:support@lingmoai.com') : handleSubscribe(plan.id)}
              disabled={!plan.contactUs && (loading === plan.id || (user?.plan === plan.id))}
              className={`w-full py-2.5 rounded-lg font-medium text-sm transition-all ${
                plan.highlight ? 'bg-xhs text-white hover:bg-xhs-dark' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              } ${!plan.contactUs && user?.plan === plan.id ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {plan.contactUs ? '📧 联系客服' :
               loading === plan.id ? '处理中...' :
               user?.plan === plan.id ? '当前方案' :
               plan.id === 'free' ? '免费使用' :
               `订阅 ${plan.name}`}
            </button>
          </div>
        ))}
      </div>

      <p className="text-center text-xs text-gray-400 mt-6">
        支持支付宝扫码支付 · 提交后24小时内审核开通 · 会员有效期30天
      </p>

      <div className="mt-12 max-w-2xl mx-auto">
        <h3 className="text-lg font-bold text-center mb-6">常见问题</h3>
        <div className="space-y-3">
          {[
            { q: '如何支付？', a: '支付宝扫码支付后，提交交易号，管理员审核通过后开通，通常24小时内完成。' },
            { q: '可以退款吗？', a: '订阅后7天内如未使用AI生成服务，可联系客服申请退款。使用后不支持退款。' },
            { q: '会员到期后怎么办？', a: '到期后自动恢复免费版，可随时再次订阅。如需续费，扫码支付后自动开通。' },
            { q: '免费版有哪些限制？', a: '每天可使用1次AI生成，历史记录保留7天。升级专业版后无限制。' },
            { q: '企业版适合谁？', a: '适合团队协作、批量内容创作的公司用户。包含5人团队、API接口和专属客服。' },
            { q: 'AI生成的内容会被别人看到吗？', a: '不会。所有内容仅你本人可见，我们不会用于训练模型或分享给第三方。' },
          ].map((faq, i) => (
            <details key={i} className="group bg-white border border-gray-100 rounded-xl p-4">
              <summary className="flex items-center justify-between cursor-pointer text-sm font-medium text-gray-700 hover:text-gray-900 list-none">
                {faq.q}
                <svg className="w-4 h-4 text-gray-300 group-open:rotate-180 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
              </summary>
              <p className="mt-2 text-sm text-gray-500 leading-relaxed">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>

      {payModal && (
        <ManualPayModal
          plan={payModal.plan}
          amount={payModal.amount}
          onClose={() => setPayModal(null)}
        />
      )}
    </div>
  );
}
