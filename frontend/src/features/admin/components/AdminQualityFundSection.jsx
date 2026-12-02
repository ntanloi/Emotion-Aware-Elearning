import React, { useEffect, useState } from 'react'
import { getAdminQualityFund } from '@admin/api/lessonAlerts.js'
import { formatVnDateTime } from '@shared/utils/dateTime.js'
import { FlaskConical, ShieldCheck, RefreshCw } from 'lucide-react'

export default function AdminQualityFundSection() {
  const [fund, setFund] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadFund = async () => {
    try {
      setLoading(true)
      const data = await getAdminQualityFund()
      setFund(data)
    } catch (err) {
      console.warn('Lỗi tải quỹ chất lượng nền tảng:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFund()
  }, [])

  const entries = fund?.entries || []
  const formatMoney = (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`

  return (
    <div style={{ marginTop: 28 }}>
      <div
        className="card"
        style={{
          padding: 18,
          background: 'var(--surface, #ffffff)',
          border: '1px solid var(--border, #e2e8f0)',
          borderRadius: 12,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: '#eef2ff',
                color: '#4f46e5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {fund?.shadowMode ? <FlaskConical size={18} /> : <ShieldCheck size={18} />}
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>
                Quỹ chất lượng nền tảng (Khấu trừ Escrow Mức 2 &amp; Shadow Mode)
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>
                {fund?.shadowMode
                  ? `Shadow Mode đang BẬT — các khoản ${fund?.escrowDeductionPercent ?? 10}% escrow quá hạn chỉ được ghi mô phỏng, chưa trừ tiền thật của giảng viên.`
                  : `Đang áp dụng khấu trừ thật ${fund?.escrowDeductionPercent ?? 10}% tổng quỹ giữ (HOLDING) của khóa học quá hạn vào quỹ chất lượng.`}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="admin-btn admin-btn-secondary sm flex-row"
            style={{ gap: 6 }}
            onClick={loadFund}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Làm mới
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 16 }}>
          <div style={{ padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border, #e2e8f0)' }}>
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>Quỹ chất lượng thực thu</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#0f172a' }}>{formatMoney(fund?.realFundTotal)}</div>
          </div>
          <div style={{ padding: 12, borderRadius: 8, background: '#f5f3ff', border: '1px solid #ddd6fe' }}>
            <div style={{ fontSize: 12, color: '#5b21b6' }}>Tổng mô phỏng Shadow Mode</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#5b21b6' }}>{formatMoney(fund?.shadowSimulatedTotal)}</div>
          </div>
          <div style={{ padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border, #e2e8f0)' }}>
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>Số bút toán quỹ chất lượng</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#0f172a' }}>{entries.length}</div>
          </div>
        </div>

        {loading && !fund ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-dim)' }}>Đang tải dữ liệu quỹ chất lượng...</p>
        ) : entries.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-dim)' }}>
            Chưa phát sinh bút toán khấu trừ hoặc mô phỏng Shadow Mode nào.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1.5px solid var(--border)', textAlign: 'left', color: 'var(--text-dim)' }}>
                  <th style={{ padding: '9px 12px' }}>Ticket</th>
                  <th style={{ padding: '9px 12px' }}>Khóa học / GV</th>
                  <th style={{ padding: '9px 12px', textAlign: 'right' }}>Số tiền (10% Escrow)</th>
                  <th style={{ padding: '9px 12px' }}>Chế độ</th>
                  <th style={{ padding: '9px 12px' }}>Ghi chú</th>
                  <th style={{ padding: '9px 12px' }}>Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id} style={{ borderBottom: '1px solid var(--border-subtle, #f1f5f9)' }}>
                    <td style={{ padding: '10px 12px', fontFamily: 'monospace', fontSize: 12 }}>
                      #{entry.ticketId?.slice(0, 8)}
                    </td>
                    <td style={{ padding: '10px 12px', fontFamily: 'monospace', fontSize: 11.5 }}>
                      <div>Course: {entry.courseId?.slice(0, 8)}</div>
                      <div style={{ color: 'var(--text-dim)' }}>GV: {entry.teacherId?.slice(0, 8)}</div>
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: entry.shadowMode ? '#5b21b6' : '#dc2626' }}>
                      {formatMoney(entry.amount)}
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      {entry.shadowMode ? (
                        <span style={{ background: '#ede9fe', color: '#5b21b6', padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600 }}>
                          Shadow (Thử nghiệm)
                        </span>
                      ) : (
                        <span style={{ background: '#fee2e2', color: '#991b1b', padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600 }}>
                          Thực trừ
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '10px 12px', fontSize: 12 }}>{entry.note || '—'}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: 'var(--text-dim)' }}>
                      {formatVnDateTime(entry.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
