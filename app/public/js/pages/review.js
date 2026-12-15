// YC4 – BM3, QĐ4: duyệt test case – hàng đợi của QA Lead. Bản nháp tạo từ đề xuất AI cũng phải qua bước này (QĐ16).
import { state, api, esc, pill, fmtDate, toast, toastError, bind } from '../core.js';
import { openTestCase } from './testcases.js';
import { updateReviewBadge } from '../main.js';

export async function renderReview(page) {
  const q = new URLSearchParams({ status: 'PENDING_REVIEW' });
  if (state.projectId) q.set('project_id', state.projectId);
  const list = await api(`/testcases?${q}`);

  page.innerHTML = `
    <div class="page-head">
      <div><h1>Duyệt ca kiểm thử</h1><p>${list.length} ca kiểm thử đang chờ duyệt. Bấm vào dòng để xem chi tiết, duyệt hoặc trả lại kèm ghi chú.</p></div>
      ${list.length ? '<button class="btn success" id="approve-all">✓ Duyệt tất cả mục đã chọn</button>' : ''}
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th><input type="checkbox" id="rv-all" aria-label="Chọn tất cả"></th><th>Mã</th><th>Tiêu đề</th><th>Yêu cầu</th><th>Loại</th><th>Ưu tiên</th><th>Nguồn</th><th>Gửi lúc</th></tr></thead>
      <tbody>${list.map((t) => `
        <tr class="clickable" data-id="${t.id}"><td data-nocl><input type="checkbox" class="rv-sel" value="${t.id}" aria-label="Chọn ${esc(t.code)}"></td>
        <td class="mono">${esc(t.code)}</td><td>${esc(t.title)}<div class="small muted">${esc(t.steps.length)} bước · ${t.acs.length} tiêu chí · ${esc(t.expected_result.slice(0, 90))}</div>${t.proposal_id ? `<div class="small"><span class="pill AI">Từ đề xuất AI #${t.proposal_id}</span></div>` : ''}${t.needs_review ? ' <span class="pill flag">⚑ Cần xem lại</span>' : ''}</td>
        <td>${esc(t.story_code)}</td><td>${esc(t.type)}</td><td>${pill(t.priority)}</td><td>${pill(t.source)}</td><td class="small">${fmtDate(t.updated_at)}</td></tr>`).join('')
        || '<tr><td colspan="8" class="empty">🎉 Không có ca kiểm thử nào chờ duyệt</td></tr>'}
      </tbody>
    </table></div>`;

  const reload = () => renderReview(page);
  bind(page, 'tr[data-id]', 'click', (e, tr) => !e.target.closest('[data-nocl]') && openTestCase(Number(tr.dataset.id), reload));
  page.querySelector('#rv-all')?.addEventListener('change', (e) => page.querySelectorAll('.rv-sel').forEach((c) => (c.checked = e.target.checked)));
  page.querySelector('#approve-all')?.addEventListener('click', async () => {
    const ids = [...page.querySelectorAll('.rv-sel:checked')].map((c) => Number(c.value));
    if (!ids.length) return toast('Chưa chọn ca kiểm thử nào', 'error');
    try {
      let flagged = 0;
      for (const id of ids) flagged += (await api(`/testcases/${id}/review`, { method: 'POST', body: { decision: 'APPROVED', note: 'Duyệt hàng loạt' } })).needs_review ? 1 : 0;
      toast(`Đã duyệt ${ids.length} ca kiểm thử${flagged ? `, ${flagged} ca kiểm thử vẫn còn cờ Cần xem lại` : ''}`, 'success');
      updateReviewBadge();
      reload();
    } catch (e) {
      toastError(e);
    }
  });
}
