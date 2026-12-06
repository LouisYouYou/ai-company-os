export interface ServiceInfo {
  code: string;
  name: string;
  setup_fee_range: string;
  monthly_fee_range: string;
  description: string;
  target_customers: string;
}

export function getAllServices(): ServiceInfo[] {
  return [
    {
      code: "SVC-WEB",
      name: "企業網站架設",
      setup_fee_range: "60,000 – 150,000 TWD",
      monthly_fee_range: "3,000 – 8,000 TWD",
      description: "企業形象官網，支援 SEO 結構化資料",
      target_customers: "中型企業、B2B",
    },
    {
      code: "SVC-BRD",
      name: "商家/品牌網站",
      setup_fee_range: "30,000 – 80,000 TWD",
      monthly_fee_range: "2,000 – 5,000 TWD",
      description: "餐廳、診所、小型品牌官網",
      target_customers: "小型商家、品牌",
    },
    {
      code: "SVC-SEO",
      name: "SEO/GEO 搜尋最佳化",
      setup_fee_range: "20,000 – 50,000 TWD",
      monthly_fee_range: "5,000 – 15,000 TWD",
      description: "關鍵字策略、本地 SEO、AI 搜尋引擎優化",
      target_customers: "所有需要搜尋能見度的客戶",
    },
    {
      code: "SVC-GMB",
      name: "Google 商家優化",
      setup_fee_range: "10,000 – 30,000 TWD",
      monthly_fee_range: "3,000 – 10,000 TWD",
      description: "Google Business Profile 設定、評論管理、地圖曝光",
      target_customers: "實體店家",
    },
    {
      code: "SVC-BOT",
      name: "AI Chatbot / LINE Bot",
      setup_fee_range: "40,000 – 120,000 TWD",
      monthly_fee_range: "3,000 – 10,000 TWD",
      description: "LINE 官方帳號自動化、FAQ 機器人、訂位系統",
      target_customers: "餐飲、零售、服務業",
    },
    {
      code: "SVC-RAG",
      name: "RAG 知識庫 / MCP",
      setup_fee_range: "60,000 – 200,000 TWD",
      monthly_fee_range: "5,000 – 20,000 TWD",
      description: "企業內部 AI 知識庫、文件智能搜尋",
      target_customers: "中大型企業",
    },
    {
      code: "SVC-OBS",
      name: "Obsidian AI 第二大腦",
      setup_fee_range: "20,000 – 60,000 TWD",
      monthly_fee_range: "2,000 – 5,000 TWD",
      description: "個人/企業知識管理系統建置",
      target_customers: "知識工作者、管理階層",
    },
    {
      code: "SVC-API",
      name: "API 與企業系統整合",
      setup_fee_range: "50,000 – 200,000 TWD",
      monthly_fee_range: "5,000 – 15,000 TWD",
      description: "ERP、CRM、第三方 API 整合",
      target_customers: "有既有系統的企業",
    },
    {
      code: "SVC-PYT",
      name: "Python 流程自動化",
      setup_fee_range: "30,000 – 100,000 TWD",
      monthly_fee_range: "3,000 – 10,000 TWD",
      description: "資料處理、報表自動化、定期任務",
      target_customers: "所有企業",
    },
    {
      code: "SVC-PLC",
      name: "PLC/AMHS 技術文件",
      setup_fee_range: "30,000 – 100,000 TWD",
      monthly_fee_range: "視需求",
      description: "工業自動化技術文件、GX Works 程式審查",
      target_customers: "工業製造業",
    },
    {
      code: "SVC-MNT",
      name: "網站維護及資安檢查",
      setup_fee_range: "含建置費",
      monthly_fee_range: "2,000 – 8,000 TWD",
      description: "安全更新、備份、效能監控、月報告",
      target_customers: "所有現有客戶",
    },
  ];
}
