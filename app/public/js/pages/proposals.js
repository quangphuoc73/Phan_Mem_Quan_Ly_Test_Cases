// YC16 – BM14, BM15, QĐ16: rà soát và áp dụng đề xuất AI. Tester và QA Lead xem; chỉ QA Lead chấp nhận hoặc từ chối.
import { state, api, esc, can, pill, fmtDate, toast, toastError, modal, bind, busy, LABEL } from '../core.js';
import { updateReviewBadge } from '../main.js';

const TC_FIELDS = [['title', 'Tiêu đề'], ['precondition', 'Điều kiện tiên quyết'], ['steps', 'Các bước'], ['expected_result', 'Kết quả mong đợi'], ['priority', 'Ưu tiên'], ['type', 'Loại']];
const val = (v) => (Array.isArray(v) ? v.map((s, i) => `${i + 1}. ${s}`).join('\n') : v ?? '');

// BM15: nội dung trước (test hiện tại) và sau (đề xuất)
function compare(p) {
  if (!p.content) return '';
  const rows = TC_FIELDS.map(([k, l]) => {
    const before = p.before ? val(p.before[k]) : '';
    const after = val(p.content[k]);
    const same = p.before && before === after;
    return `<tr><td>${l}</td>${p.before ? `<td class="${same ? '' : 'diff-old'}" style="white-space:pre-wrap">${esc(before)}</td>` : ''}
      <td class="${same ? '' : 'diff-new'}" style="white-space:pre-wrap">${esc(after)}</td></tr>`;
  }).join('');
  return `<div class="table-wrap mt"><table><thead><tr><th>Trường</th>${p.before ? '<th>Trước (ca kiểm thử hiện tại)</th>' : ''}<th>Sau (đề xuất)</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function card(p) {
  const source = p.source_part === 'AC' ? `Tiêu chí: <i>${esc(p.source_ac)}</i>` : esc(LABEL[p.source_part]);
  return `<div class="card mt" data-proposal="${p.id}">
    <div class="row">
      ${pill(p.type)} <b>#${p.id}</b>${p.redo_of ? ` <span class="pill AI" title="AI đề xuất lại cho cùng mục">🔄 đề xuất lại của #${p.redo_of}</span>` : ''}${p.scope_test && !p.redo_of ? ' <span class="pill AI" title="Từ nút AI phân tích trong cửa sổ ca kiểm thử gắn cờ">🤖 phân tích riêng</span>' : ''}
      ${p.tc_code ? `<span class="mono">${esc(p.tc_code)}</span> – ${esc(p.tc_title || '')}` : '<span class="muted">(Ca kiểm thử mới)</span>'}
      <span class="small muted">· ${esc(p.story_code)} · phân tích ở v${p.req_version}</span>
      <span class="spacer"></span>${pill(p.status)}
    </div>
    <p class="mt" style="margin-bottom:4px"><b>Lý do:</b> ${esc(p.reason)}</p>
    <p class="small muted" style="margin:0">Phần thay đổi nguồn: ${source}</p>
    ${compare(p)}
    ${p.status !== 'PENDING' ? `<p class="small muted mt">${esc(p.decided_by_name || '')} · ${esc(fmtDate(p.decided_at))}${p.note ? ` · Ghi chú: ${esc(p.note)}` : ''}
      ${p.result_tc_code ? ` · Kết quả: <span class="mono">${esc(p.result_tc_code)}</span> (bản nháp phải qua duyệt YC4)` : ''}</p>` : ''}
    ${p.status === 'PENDING' && can('proposal:review') ? `<div class="row mt">
      <button class="btn success sm" data-accept="${p.id}">✓ Chấp nhận</button>
      <button class="btn danger sm" data-reject="${p.id}">✕ Từ chối</button>
      ${can('ai:use') ? `<button class="btn ai sm" data-redo="${p.id}" title="AI xem lại riêng mục này và đưa phương án khác; đề xuất hiện tại vẫn giữ để so sánh">🔄 Đề xuất lại</button>` : ''}
      <span class="small muted">${{ UPDATE: 'Chấp nhận: ca kiểm thử về Nháp theo nội dung đề xuất, phải duyệt lại.', MISSING: 'Chấp nhận: tạo ca kiểm thử nháp mới nguồn AI.', RERUN: 'Chấp nhận: thêm ca kiểm thử vào bộ hồi quy của thay đổi này.', CLARIFY: 'Chấp nhận: ghi nhận để trao đổi với PO/BA trên Jira.' }[p.type]}</span>
    </div>` : ''}
  </div>`;
}

// Nhiều đề xuất Nên chạy lại đang chờ của cùng requirement, cùng phiên bản: gom thành một thẻ, chọn rồi xử lý cả nhóm.
// Đề xuất Cần sửa, Còn thiếu, Cần làm rõ được đưa lên trước để không bị lấp giữa danh sách dài.
function rerunGroupCard(g) {
  const review = can('proposal:review');
  const [first] = g;
  return `<div class="card mt" data-rerun-group>
    <div class="row">${pill('RERUN')} <b>Nên chạy lại ${g.length} ca kiểm thử</b>
      <span class="small muted">· ${esc(first.story_code)} · phân tích ở v${first.req_version}</span><span class="spacer"></span>${pill('PENDING')}</div>
    <p class="small muted mt" style="margin-bottom:6px">AI cho rằng các ca kiểm thử này vẫn đúng với yêu cầu mới nhưng nên chạy lại.
      ${review ? 'Bỏ chọn ca kiểm thử không cần chạy lại, rồi chấp nhận (thêm vào bộ hồi quy của thay đổi này) hoặc từ chối cả nhóm đã chọn.' : ''}</p>
    <div class="table-wrap"><table><thead><tr>${review ? '<th><input type="checkbox" data-rr-all checked aria-label="Chọn tất cả"></th>' : ''}
      <th>Đề xuất</th><th>Ca kiểm thử</th><th>Lý do của AI</th></tr></thead><tbody>
      ${g.map((p) => `<tr>${review ? `<td><input type="checkbox" class="rr-sel" value="${p.id}" checked aria-label="Chọn đề xuất #${p.id}"></td>` : ''}
        <td>#${p.id}</td><td><span class="mono">${esc(p.tc_code)}</span> – ${esc(p.tc_title || '')}</td><td class="small">${esc(p.reason)}</td></tr>`).join('')}
    </tbody></table></div>
    ${review ? `<div class="row mt">
      <button class="btn success sm" data-rr="ACCEPT">✓ Chấp nhận mục đã chọn</button>
      <button class="btn danger sm" data-rr="REJECT">✕ Từ chối mục đã chọn</button>
      <span class="small muted" data-rr-count>Đã chọn ${g.length}/${g.length}</span></div>` : ''}
  </div>`;
}

function arrange(list) {
  const groups = new Map();
  for (const p of list) {
    if (p.type !== 'RERUN' || p.status !== 'PENDING' || !p.test_case_id) continue;
    const k = `${p.story_id}:${p.req_version}`;
    groups.set(k, [...(groups.get(k) || []), p]);
  }
  const grouped = new Set([...groups.values()].filter((g) => g.length > 1).flat().map((p) => p.id));
  const singles = list.filter((p) => !grouped.has(p.id));
  const pendingFirst = [...singles.filter((p) => p.status === 'PENDING'), ...singles.filter((p) => p.status !== 'PENDING')];
  const head = pendingFirst.filter((p) => p.status === 'PENDING').map(card);
  const tail = pendingFirst.filter((p) => p.status !== 'PENDING').map(card);
  return [...head, ...[...groups.values()].filter((g) => g.length > 1).map(rerunGroupCard), ...tail].join('');
}

// Danh sách thẻ đề xuất dùng chung cho màn hình Đề xuất AI và chi tiết requirement
export async function proposalCards(box, filter, onChange, { title = '', hideEmpty = false } = {}) {
  const list = await api(`/proposals?${new URLSearchParams(Object.entries(filter).filter(([, v]) => v))}`);
  if (!list.length && hideEmpty) return (box.innerHTML = '');
  box.innerHTML = `${title ? `<h2 class="mt">${esc(title)} (${list.length})</h2>` : ''}${arrange(list) || '<div class="empty card mt">Không có đề xuất nào</div>'}`;
  box.querySelectorAll('[data-rerun-group]').forEach((g) => {
    const sel = () => [...g.querySelectorAll('.rr-sel:checked')].map((x) => Number(x.value));
    const count = () => {
      const n = sel().length;
      const all = g.querySelectorAll('.rr-sel').length;
      g.querySelector('[data-rr-count]').textContent = `Đã chọn ${n}/${all}`;
      g.querySelectorAll('[data-rr]').forEach((b) => (b.disabled = !n));
      g.querySelector('[data-rr-all]').checked = n === all;
    };
    g.querySelector('[data-rr-all]')?.addEventListener('change', (e) => {
      g.querySelectorAll('.rr-sel').forEach((x) => (x.checked = e.target.checked));
      count();
    });
    g.querySelectorAll('.rr-sel').forEach((x) => x.addEventListener('change', count));
    const send = async (b, decision, note) => {
      const r = await busy(b, () => api('/proposals/decisions', { method: 'POST', body: { ids: sel(), decision, note } }));
      toast(`${decision === 'ACCEPT' ? 'Đã chấp nhận' : 'Đã từ chối'} ${r.done.length} đề xuất Nên chạy lại${r.failed.length ? ` · ${r.failed.length} không xử lý được: ${r.failed[0].error}` : ''}`,
        r.failed.length ? 'error' : 'success');
      updateReviewBadge();
      onChange();
    };
    g.querySelector('[data-rr="ACCEPT"]')?.addEventListener('click', (e) => send(e.currentTarget, 'ACCEPT').catch(toastError));
    g.querySelector('[data-rr="REJECT"]')?.addEventListener('click', () => {
      const m = modal({
        title: `Từ chối ${sel().length} đề xuất Nên chạy lại`,
        body: '<form id="rr-form"><div class="field"><label>Ghi chú (bắt buộc, QĐ16), dùng chung cho các đề xuất đã chọn</label><textarea name="note" rows="3" required minlength="2"></textarea></div></form>',
        foot: '<button class="btn" data-close>Hủy</button><button class="btn danger solid" id="rr-save">Từ chối</button>',
      });
      m.el.querySelector('#rr-save').addEventListener('click', async (e) => {
        const f = m.el.querySelector('#rr-form');
        if (!f.reportValidity()) return;
        try {
          await send(e.currentTarget, 'REJECT', f.note.value);
          m.close();
        } catch (err) {
          toastError(err);
        }
      });
    });
  });
  bind(box, '[data-accept]', 'click', async (_e, b) => {
    try {
      await busy(b, () => api(`/proposals/${b.dataset.accept}/decision`, { method: 'POST', body: { decision: 'ACCEPT' } }));
      toast('Đã chấp nhận đề xuất', 'success');
      updateReviewBadge();
    } catch (err) {
      toastError(err); // VD Lỗi thời: requirement hoặc test đã đổi sau khi phân tích
    }
    onChange();
  });
  bind(box, '[data-redo]', 'click', async (_e, b) => {
    try {
      const r = await busy(b, () => api(`/proposals/${b.dataset.redo}/redo`, { method: 'POST' }), 'AI đang đề xuất lại...');
      toast(`AI đã đưa ${r.proposals.length} phương án mới (đặt cạnh đề xuất #${b.dataset.redo}). Chấp nhận bản nào thì bản còn lại thành Lỗi thời.`, 'success');
      updateReviewBadge();
    } catch (err) {
      toastError(err);
    }
    onChange();
  });
  bind(box, '[data-reject]', 'click', (_e, b) => {
    const m = modal({
      title: `Từ chối đề xuất #${b.dataset.reject}`,
      body: '<form id="rj-form"><div class="field"><label>Ghi chú (bắt buộc, QĐ16)</label><textarea name="note" rows="3" required minlength="2"></textarea></div></form>',
      foot: '<button class="btn" data-close>Hủy</button><button class="btn danger solid" id="rj-save">Từ chối</button>',
    });
    m.el.querySelector('#rj-save').addEventListener('click', async (e) => {
      const f = m.el.querySelector('#rj-form');
      if (!f.reportValidity()) return;
      try {
        await busy(e.currentTarget, () => api(`/proposals/${b.dataset.reject}/decision`, { method: 'POST', body: { decision: 'REJECT', note: f.note.value } }));
        m.close();
        toast('Đã từ chối đề xuất', 'success');
        onChange();
      } catch (err) {
        toastError(err);
      }
    });
  });
}

export async function renderProposals(page) {
  let status = 'PENDING';
  page.innerHTML = `
    <div class="page-head"><div><h1>Đề xuất AI</h1>
      <p>Kết quả phân tích ảnh hưởng (YC15) khi yêu cầu đổi trên Jira. 4 loại: Cần sửa, Còn thiếu, Nên chạy lại, Cần làm rõ.
      Yêu cầu hoặc ca kiểm thử đã đổi sau lúc phân tích thì đề xuất chuyển <b>Lỗi thời</b> (QĐ16).</p></div></div>
    ${can('proposal:review') ? '' : '<div class="alert info">Bạn xem được đề xuất; chỉ Trưởng nhóm QA được chấp nhận hoặc từ chối.</div>'}
    <div class="tabs">${['PENDING', 'ACCEPTED', 'REJECTED', 'OUTDATED', ''].map((s) => `<button data-st="${s}" class="${s === status ? 'active' : ''}">${s ? esc(LABEL[s]) : 'Tất cả'}</button>`).join('')}</div>
    <div id="pp-box"></div>`;
  const box = page.querySelector('#pp-box');
  const load = () => proposalCards(box, { status, project_id: state.projectId || '' }, () => load().catch(toastError));
  bind(page, '[data-st]', 'click', (_e, b) => {
    status = b.dataset.st;
    page.querySelectorAll('[data-st]').forEach((x) => x.classList.toggle('active', x === b));
    load().catch(toastError);
  });
  await load();
}
