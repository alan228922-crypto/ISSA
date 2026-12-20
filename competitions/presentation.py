"""安全、可執行的說明；不透傳異常原文。"""
MESSAGES = {
    'PERMISSION_DENIED': '沒有這場賽事的管理許可權。請聯絡賽事負責人確認有效的管理員資格。',
    'ROLE_NOT_ALLOWED': '這裡只能建立參賽賬號。請返回參賽隊伍管理。',
    'EVENT_PURGED': '賽事資料已清理，不能繼續管理參賽資格。請返回賽事列表。',
    'EVENT_STATUS_NOT_ALLOWED': '賽事當前只允許檢視歷史，不能變更參賽資格。請返回隊伍列表。',
    'EVENT_ACCESS_EXPIRED': '賽事操作期限已結束，不能繼續變更。請聯絡賽事負責人。',
    'PROVISIONING_STATUS_POLICY_GAP': '進行中的賽事暫不支援批次開戶。請使用單筆新增隊伍。',
    'INVALID_PROVISIONING_ROW': '輸入格式不正確。請檢查隊伍編號、初始憑證及檔案列後重新預覽。',
    'DUPLICATE_INPUT': '同一隊伍重複出現。請移除重複列後重新預覽。',
    'ACCOUNT_ALREADY_EXISTS': '賬號已存在。請核實同一隊伍後使用“加入既有賬號”。',
    'INVALID_PREVIEW': '確認資料無效或已變更。請重新預覽，不要重複使用舊頁面。',
    'EXPIRED_PREVIEW': '預覽已過期。請重新輸入並預覽後再確認。',
    'PREVIEW_STATE_CHANGED': '賬號或參賽資格已經變化。請重新整理隊伍列表，重新核實並預覽。',
    'PARTICIPANT_MANAGEMENT_BUSY': '賽事暫時繁忙，尚未完成操作。請稍後重新確認。',
    'USER_ROLE_CONFLICT': '賬號身分不符合參賽要求。請聯絡賽事負責人，不要覆蓋既有賬號。',
    'ACCOUNT_INACTIVE': '賬號目前停用。此處不能恢復賬號，請聯絡賽事負責人。',
    'MEMBERSHIP_NOT_FOUND': '找不到此賽事的參賽資格。請返回隊伍列表重新選擇。',
}


def participant_error_message(code):
    return MESSAGES.get(code, '暫時無法完成操作。請返回隊伍列表重新預覽；若仍失敗，請聯絡賽事負責人。')
