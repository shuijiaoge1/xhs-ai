import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../api';
import { useToast } from '../components/Toast';

export default function Calendar() {
  const toast = useToast();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [schedules, setSchedules] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ title: '', content: '', scheduledDate: '', scheduledTime: '09:00' });
  const [loading, setLoading] = useState(false);
  const [dueItems, setDueItems] = useState([]);
  const dismissedRef = useRef(new Set());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`;

  const load = useCallback(() => {
    api.getSchedules(monthStr).then(d => setSchedules(d.items)).catch(err => console.error('API failed:', err));
  }, [monthStr]);

  useEffect(() => { load(); }, [load]);

  // Poll for due schedules
  useEffect(() => {
    const checkDue = () => {
      api.getDueSchedules().then(d => {
        setDueItems(prev => {
          const serverIds = new Set(d.items.map(i => i.id));
          const kept = prev.filter(i => serverIds.has(i.id) && !dismissedRef.current.has(i.id));
          const existingIds = new Set(prev.map(i => i.id));
          const fresh = d.items.filter(i => !dismissedRef.current.has(i.id) && !existingIds.has(i.id));
          return [...fresh, ...kept];
        });
      }).catch(err => console.error('API failed:', err));
    };
    checkDue();
    const t = setInterval(checkDue, 30000);
    return () => clearInterval(t);
  }, []);

  const dismissItem = async (id) => {
    dismissedRef.current.add(id);
    setDueItems(prev => prev.filter(i => i.id !== id));
    await api.dismissSchedule(id).catch(err => console.error('API failed:', err));
  };

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();

  const getScheduleForDate = (day) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return schedules.filter(s => s.scheduled_date === dateStr);
  };

  const handleDateClick = (day) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    setSelectedDate(dateStr);
    const existing = schedules.filter(s => s.scheduled_date === dateStr);
    if (existing.length > 0) {
      setEditing(existing[0]);
      setForm({
        title: existing[0].title,
        content: existing[0].content,
        scheduledDate: dateStr,
        scheduledTime: existing[0].scheduled_time || '09:00',
      });
    } else {
      setEditing(null);
      setForm({ title: '', content: '', scheduledDate: dateStr, scheduledTime: '09:00' });
    }
  };

  const handleSave = async () => {
    if (!form.title.trim()) return toast.warning('请输入标题');
    setLoading(true);
    try {
      if (editing) {
        await api.updateSchedule(editing.id, form);
      } else {
        await api.createSchedule(form);
      }
      setSelectedDate(null);
      setEditing(null);
      load();
    } catch (err) {
      toast.error(err.message || '保存失败');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('确定删除？')) return;
    try {
      await api.deleteSchedule(id);
      setSelectedDate(null); setEditing(null);
      load();
    } catch (err) {
      toast.error(err.message || '删除失败');
    }
  };

  const handlePublish = async (id) => {
    try {
      await api.publishSchedule(id);
      load();
    } catch (err) {
      toast.error(err.message || '操作失败');
    }
  };

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
  const today = new Date().toISOString().slice(0, 10);

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="space-y-6">
      {/* Due notifications */}
      {dueItems.length > 0 && (
        <div className="space-y-2">
          {dueItems.map(item => (
            <div key={item.id} className="card bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-300 animate-pulse">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">{item.reminder.slice(0, 2)}</span>
                    <span className="font-semibold text-amber-800">{item.title}</span>
                  </div>
                  <p className="text-sm text-amber-600">{item.reminder.slice(2)}</p>
                  <p className="text-xs text-amber-400 mt-1">排期时间：{item.scheduled_date} {item.scheduled_time || '09:00'}</p>
                </div>
                <div className="flex gap-1.5 flex-shrink-0">
                  <button onClick={() => copyText(item.content, () => toast.success('已复制，去小红书粘贴发布吧～'))} className="btn-primary text-xs px-3 py-1.5">一键复制</button>
                  <button onClick={() => dismissItem(item.id)} className="text-xs text-amber-400 hover:text-amber-600 px-2 py-1.5">知道了</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">内容日历</h2>
        <div className="flex items-center gap-2">
          <button onClick={prevMonth} className="px-3 py-1.5 bg-gray-100 rounded-lg text-sm hover:bg-gray-200">◀</button>
          <span className="text-sm font-medium min-w-[100px] text-center">
            {year}年{month + 1}月
          </span>
          <button onClick={nextMonth} className="px-3 py-1.5 bg-gray-100 rounded-lg text-sm hover:bg-gray-200">▶</button>
          <button onClick={() => setCurrentDate(new Date())} className="px-2 py-1.5 text-xs bg-xhs/10 text-xhs rounded-lg hover:bg-xhs/20">今天</button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4 md:gap-6">
        {/* Calendar Grid */}
        <div className="card p-3 md:p-6">
          <div className="grid grid-cols-7 gap-0.5 md:gap-1 mb-1 md:mb-2">
            {weekDays.map(w => (
              <div key={w} className="text-center text-[10px] md:text-xs text-gray-400 py-0.5 md:py-1">{w}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5 md:gap-1">
            {cells.map((day, i) => {
              if (!day) return <div key={`e${i}`} />;
              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const daySchedules = getScheduleForDate(day);
              const isToday = dateStr === today;
              const isSelected = dateStr === selectedDate;
              return (
                <button
                  key={day}
                  onClick={() => handleDateClick(day)}
                  className={`aspect-square rounded-lg flex flex-col items-center justify-center text-xs md:text-sm transition-colors min-h-[36px] md:min-h-0
                    ${isSelected ? 'bg-xhs text-white' : isToday ? 'bg-xhs/10 text-xhs font-bold' : 'hover:bg-gray-100 text-gray-700'}
                  `}
                >
                  {day}
                  {daySchedules.length > 0 && (
                    <div className="flex gap-0.5 mt-0.5">
                      {daySchedules.map(s => (
                        <span key={s.id} className={`w-1 md:w-1.5 h-1 md:h-1.5 rounded-full ${s.status === 'published' ? 'bg-green-400' : 'bg-xhs'}`} />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Date Detail */}
        <div className="card">
          {selectedDate ? (
            <div className="space-y-4">
              <h3 className="font-semibold">{selectedDate} {selectedDate === today ? '(今天)' : ''}</h3>

              {/* Existing schedules for this date */}
              {schedules.filter(s => s.scheduled_date === selectedDate && s.id !== editing?.id).map(s => (
                <div key={s.id} className="p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium">{s.title}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${s.status === 'published' ? 'bg-green-100 text-green-600' : 'bg-amber-100 text-amber-600'}`}>
                      {s.status === 'published' ? '已发布' : '待发布 ' + (s.scheduled_time || '09:00')}
                    </span>
                  </div>
                  {s.content && <p className="text-xs text-gray-400 line-clamp-3">{s.content}</p>}
                </div>
              ))}

              {/* Edit form */}
              <div className="space-y-3 border-t pt-3">
                <input className="input-field" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
                  placeholder="标题（例如：春季护肤好物推荐）" />
                <textarea className="input-field h-24 resize-none" value={form.content} onChange={e => setForm({ ...form, content: e.target.value })}
                  placeholder="笔记内容（可从创作页生成后粘贴过来）" />
                <div className="flex items-center gap-2">
                  <input type="date" value={form.scheduledDate} onChange={e => setForm({ ...form, scheduledDate: e.target.value })}
                    className="input-field flex-1 text-sm" />
                  <input type="time" value={form.scheduledTime} onChange={e => setForm({ ...form, scheduledTime: e.target.value })}
                    className="input-field w-24 text-sm" />
                </div>
                <div className="flex gap-2">
                  <button onClick={handleSave} disabled={loading} className="btn-primary flex-1">
                    {loading ? '保存中...' : editing ? '更新' : '添加到日历'}
                  </button>
                  {editing && (
                    <>
                      <button onClick={() => handlePublish(editing.id)}
                        className="bg-green-500 text-white px-4 py-2 rounded-lg text-sm">标记已发布</button>
                      <button onClick={() => handleDelete(editing.id)}
                        className="bg-red-50 text-red-500 px-4 py-2 rounded-lg text-sm">删除</button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-16 text-gray-400 text-sm">
              点击日历中的日期，添加排期内容
              <br /><span className="text-xs mt-1 block">到达设定时间后，页面会自动弹出提醒</span>
            </div>
          )}
        </div>
      </div>

      {/* Upcoming */}
      <div className="card p-4 md:p-6">
        <h3 className="font-semibold mb-3">即将发布</h3>
        {schedules.filter(s => s.status === 'scheduled').slice(0, 5).length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-8">暂无排期，点击日历日期开始规划</p>
        ) : (
          <div className="space-y-1.5">
            {schedules.filter(s => s.status === 'scheduled').sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date)).slice(0, 5).map(s => (
              <div key={s.id} className="flex items-center gap-2 md:gap-3 p-2.5 rounded-lg hover:bg-gray-50">
                <span className="text-xs text-xhs font-medium w-20 md:w-28 flex-shrink-0">{s.scheduled_date} {s.scheduled_time || '09:00'}</span>
                <span className="text-sm flex-1 truncate">{s.title}</span>
                <span className="text-xs text-gray-400 flex-shrink-0">{s.platform}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function copyText(text, onDone) {
  if (!text) return;
  const done = () => { if (onDone) onDone(); };
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done).catch(err => console.error('API failed:', err));
  } else {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (_) {}
    document.body.removeChild(ta);
  }
}
