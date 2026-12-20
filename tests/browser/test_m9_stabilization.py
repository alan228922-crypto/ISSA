"""M9 儲存提示必須與真實提交結果一致，不改變所選分析的所有權。"""

import pytest
from playwright.sync_api import expect

from tests.application.test_physical_draft import context
from tests.browser.test_m9_public_teaching_loop import public_page, draw_triangle, analyze
from tests.browser.test_m9_reflection_handoff import db_read

pytestmark = [pytest.mark.browser, pytest.mark.django_db(transaction=True)]


def test_submitted_reflection_save_is_not_reported_as_unwritten_after_run_switch(public_page, tmp_path):
    """舊儲存已落庫、回包尚未顯示時，切換提示不能聲稱它未寫入。"""
    from learning.models import Reflection

    page, _, project = public_page
    draw_triangle(page)
    first = analyze(page)
    second = analyze(page)
    assert first != second
    page.locator('[data-ux-stage-target="summary"]').click()
    page.locator('#workspace-run-select').select_option(str(first))
    page.locator('[data-ux-summary-target="reflection"]').click()
    page.get_by_role('button', name='開始反思', exact=True).click()
    root = page.locator('#workspace-reflection')
    root.locator('[name="original_reasoning"]').fill('A：先觀察荷載和支座。')

    held = []
    target = f'**/analyses/{first}/reflection/'
    page.route(target, lambda route: held.append(route) if route.request.method == 'POST' else route.continue_())
    with page.expect_request(lambda request: request.method == 'POST' and request.url.endswith(f'/analyses/{first}/reflection/')):
        root.get_by_role('button', name='儲存草稿', exact=True).click()
    page.locator('#workspace-run-select').select_option(str(second))
    expect(root.get_by_role('button', name='開始反思', exact=True)).to_be_visible()
    expect(root).to_contain_text('不會帶入')
    expect(root).not_to_contain_text('儲存成功')
    page.screenshot(path=str(tmp_path / 'r3-save-pending-on-b.png'))

    # 只延遲真實 POST 的瀏覽器回包；伺服器仍執行完整儲存與授權流程。
    response = held[0].fetch()
    assert response.status == 201
    assert db_read(lambda: Reflection.objects.get(analysis_run_id=first).original_reasoning) == 'A：先觀察荷載和支座。'
    with page.expect_response(lambda reply: reply.request.method == 'POST' and reply.url.endswith(f'/analyses/{first}/reflection/')):
        held[0].fulfill(response=response)
    expect(page.locator('#workspace-run-select')).to_have_value(str(second))
    page.screenshot(path=str(tmp_path / 'r3-save-persisted-on-a-viewing-b.png'))
    expect(root).not_to_contain_text('未寫入')
    expect(root).to_contain_text('確認')

    root.get_by_role('button', name='開始反思', exact=True).click()
    root.locator('[name="original_reasoning"]').fill('B：這是本次選擇的本地內容。')
    assert db_read(lambda: Reflection.objects.filter(analysis_run_id=second).count()) == 0
    page.locator('#workspace-run-select').select_option(str(first))
    expect(root.locator('[name="original_reasoning"]')).to_have_value('A：先觀察荷載和支座。')
    assert db_read(lambda: Reflection.objects.get(analysis_run_id=first).analysis_run.project_id) == project.pk
