import React, { useState, useEffect } from 'react';
import { api } from '../api';

export default function Admin() {
  const [key, setKey] = useState(() => localStorage.getItem('admin_key') || '');
  const [authed, setAuthed] = useState(false);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  const fetchOrders = () => {
    setLoading(true);
    api.adminPendingOrders(key).then(d => {
      setOrders(d.orders);
      setLoading(false);
    }).catch(err => {
      setMsg(err.message);
      setLoading(false);
    });
  };

  const handleAuth = (e) => {
    e.preventDefault();
    if (!key.trim()) return;
    localStorage.setItem('admin_key', key.trim());
    setAuthed(true);
    fetchOrders();
  };

  const handleActivate = async (orderId) => {
    try {
      await api.adminActivateOrder(key, orderId);
      setMsg('已激活');
      fetchOrders();
    } catch (err) {
      setMsg('激活失败: ' + err.message);
    }
  };

  const handleReject = async (orderId) => {
    if (!window.confirm('确定拒绝此订单？')) return;
    try {
      await api.adminRejectOrder(key, orderId);
      setMsg('已拒绝');
      fetchOrders();
    } catch (err) {
      setMsg('拒绝失败: ' + err.message);
    }
  };

  if (!authed) {
    return (
      <div className="max-w-sm mx-auto py-12">
        <h2 className="text-xl font-bold mb-4 text-center">管理后台</h2>
        <form onSubmit={handleAuth} className="space-y-3">
          <input
            type="password"
            value={key}
            onChange={e => setKey(e.target.value)}
            placeholder="请输入管理密钥"
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-xhs"
          />
          <button type="submit" className="w-full py-2.5 bg-xhs text-white rounded-lg font-medium text-sm">
            验证
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold">订单审核</h2>
        <button onClick={fetchOrders} disabled={loading} className="text-sm text-xhs hover:underline">
          {loading ? '刷新中...' : '刷新'}
        </button>
      </div>

      {msg && (
        <div className="mb-4 px-3 py-2 rounded-lg text-sm bg-blue-50 text-blue-600">{msg}</div>
      )}

      {orders.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <div className="text-4xl mb-2">📭</div>
          <p>暂无待审核订单</p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map(order => (
            <div key={order.id} className="bg-white rounded-xl p-4 border border-gray-100">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <span className="font-medium text-sm">{order.email || order.nickname || '用户'}</span>
                  <span className="text-gray-400 text-xs ml-2">{order.plan === 'pro' ? '专业版' : '企业版'} · ¥{order.plan === 'pro' ? '29' : '99'}</span>
                </div>
                <span className="text-xs text-gray-400">{order.created_at}</span>
              </div>
              <div className="text-xs text-gray-500 mb-3">交易号: {order.trade_no}</div>
              <div className="flex gap-2">
                <button onClick={() => handleActivate(order.id)} className="flex-1 py-2 bg-green-500 text-white rounded-lg text-sm font-medium hover:bg-green-600">
                  确认激活
                </button>
                <button onClick={() => handleReject(order.id)} className="flex-1 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm font-medium hover:bg-gray-200">
                  拒绝
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
