/* ============================================================
 * 东南亚观察 · app.js
 * 纯原生实现：数据加载 / Markdown 渲染 / 轮播 / 标签筛选 / 目录 / 中英双语
 * 依赖：marked, DOMPurify（CDN 引入，defer 加载）
 * ============================================================ */
(function () {
  'use strict';

  /* ---------- 工具函数 ---------- */
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- 图片资源版本号（cache bust） ----------
   * 图片以「路径不变、覆盖文件」的方式更新。若 URL 不带版本参数，浏览器/CDN
   * 会继续返回缓存的旧图，读者仍会看到替换前的重复配图。
   * 每次批量替换配图后，把 ASSET_V 与 5 个 HTML 里的 app.js?v= 一起升版。
   */
  var ASSET_V = '20261113a';
  function assetUrl(p) {
    var s = String(p || '');
    if (!s) return '';
    return s + (s.indexOf('?') === -1 ? '?v=' : '&v=') + ASSET_V;
  }

  /* ---------- 语言状态 ---------- */
  var LANG = (function () {
    try { return localStorage.getItem('sea-lang') || 'en'; }
    catch (e) { return 'en'; }
  })();

  // 标签中英映射
  var TAG_I18N = {
    '中资企业': 'Chinese Enterprises', '营商环境': 'Business Environment', '总部经济': 'Headquarters Economy',
    '遥感': 'Remote Sensing', '民族医药': 'Ethnic Medicine', '国际标准': 'International Standards',
    '跨境支付': 'Cross-Border Payments', '二维码支付': 'QR Code Payments', '档案': 'Archives', '数字化': 'Digitisation', '家族办公室': 'Family Office', '财富管理': 'Wealth Management', '金融监管': 'Financial Regulation', '电网': 'Power Grid', '跨境电力': 'Cross-Border Electricity', '湄公河': 'Mekong River', '运河': 'Canal', '海外安全': 'Overseas Security', '港口': 'Port', '航运': 'Shipping', '物流': 'Logistics', '东帝汶': 'Timor-Leste', '区域一体化': 'Regional Integration', '侨刊': 'Qiaokan (Hometown Newsletter)', '洪涝': 'Flooding', '气候融资': 'Climate Finance', '气候适应': 'Climate Adaptation', '廉航': 'Low-Cost Carrier', '租赁': 'Leasing', '口岸': 'Border Gate', '家族企业': 'Family Business', '数据治理': 'Data Governance', '电子支付': 'E-Payment', '零毁林': 'Deforestation-Free', '小农': 'Smallholders', '可持续认证': 'Sustainable Certification', '橡胶': 'Rubber', '行为准则': 'Code of Conduct', '海洋法': 'Law of the Sea', '尚泰集团': 'Central Group', '公司治理': 'Corporate Governance', '接班': 'Succession', '零售业': 'Retail', '奇瑞': 'Chery', '机器人': 'Robotics', '本地化': 'Localisation',
    '中秋': 'Mid-Autumn Festival', '高铁': 'High-Speed Rail', '技术转让': 'Technology Transfer', '王室': 'Monarchy', '澳门': 'Macau', '文旅': 'Culture & Tourism', '云南': 'Yunnan', '中国—东盟': 'China–ASEAN', '自贸试验区': 'Free Trade Zone', '绿电': 'Green Power', '绿色电力': 'Green Power', '新首都': 'New Capital', '海洋': 'Maritime', '电动汽车': 'Electric Vehicle', '防务': 'Defence', '君主立宪': 'Constitutional Monarchy', '竹子外交': 'Bamboo Diplomacy',
    '经济产业': 'Economy & Industry', '电子电气': 'Electrical & Electronics', '贸易顺差': 'Trade Surplus', '国家观察': 'Country Watch', '供应链': 'Supply Chain', '中国+1': 'China Plus One', '中间品贸易': 'Intermediate Goods Trade', '关键矿产': 'Critical Minerals', '量化指数': 'Quantitative Index', '城市': 'Urban', '智慧城市': 'Smart City', '城市治理': 'Urban Governance', '旅游业': 'Tourism', '产业链': 'Industrial Chain', '金融科技': 'Fintech', '电子钱包': 'E-Wallet', '一触即通': "Touch 'n Go", '商户手续费': 'Merchant Fee', '消费者保护': 'Consumer Protection', 'Grab': 'Grab', 'Atome': 'Atome',
    '地缘政治': 'Geopolitics', '内战': 'Civil War', '新能源': 'New Energy', '气候变化': 'Climate Change', '俄罗斯': 'Russia', '乌克兰': 'Ukraine', '军事合作': 'Military Cooperation', '边境': 'Border', '领土争端': 'Territorial Dispute', '阿努廷': 'Anutin', '粤语': 'Cantonese', '重庆': 'Chongqing', '航空产业': 'Aviation Industry', '航空': 'Aviation', '深圳': 'Shenzhen', '文莱': 'Brunei', '互联互通': 'Connectivity',
    '水资源': 'Water Resources', '南海': 'South China Sea', '沙巴': 'Sabah', '军事基地': 'Military Base', '安全困境': 'Security Dilemma', '华侨华人': 'Overseas Chinese', '侨务': 'Diaspora Affairs', '华商': 'Overseas Chinese Business', '商会': 'Chamber of Commerce', '闽商': 'Fujian Merchants', '潮商': 'Teochew Business', '民间外交': 'Civil Diplomacy', '产业对接': 'Industrial Matching', '体育': 'Sports', '离散叙事': 'Diaspora Narrative', '中餐出海': 'Chinese Cuisine Going Global', '文牧野': 'Wen Muye', '移民': 'Migration', '历史': 'History', '孙中山': 'Sun Yat-sen', '全球': 'Worldwide', '华南': 'South China',
    '越南': 'Vietnam', '印度尼西亚': 'Indonesia', '印度': 'India', '新加坡': 'Singapore', '核能': 'Nuclear Energy', '小型模块化反应堆': 'Small Modular Reactor (SMR)', '加拿大': 'Canada',
    '菲律宾': 'Philippines', '马尼拉': 'Manila', '唐人街': 'Chinatown', '志愿消防': 'Volunteer Firefighting', '湄公河流域': 'Mekong Basin', '生态防波堤': 'Nature-based Breakwater', '基于自然的解决方案': 'Nature-based Solutions', '海岸防护': 'Coastal Protection', '红树林': 'Mangroves',
    '人工智能': 'Artificial Intelligence', '制造业': 'Manufacturing', '半导体': 'Semiconductor',
    '业务流程外包': 'Business Process Outsourcing', '全球能力中心': 'Global Capability Centre',
    '社会文化': 'Society & Culture', '社会政策': 'Social Policy', '法律': 'Law', '外国代理人': 'Foreign Agents', '舆论战': 'Information Warfare', '文化认同': 'Cultural Identity', '文化挪用': 'Cultural Appropriation', '离散族群': 'Diaspora', '亚裔': 'Asian', '仇恨犯罪': 'Hate Crime', '身份政治': 'Identity Politics',
    '马来西亚': 'Malaysia', '砂拉越': 'Sarawak', '自治': 'Autonomy', '人才外流': 'Brain Drain', '人才回流': 'Talent Repatriation', '双重国籍': 'Dual Citizenship', '马六甲': 'Malacca', '马华公会': 'Malaysian Chinese Association', '国阵': 'Barisan Nasional', '巫统': 'UMNO', '国民联盟': 'Perikatan Nasional', '甲州选举': 'Malacca State Election', '魏家祥': 'Wee Ka Siong', '中马关系': 'China–Malaysia Relations', '进博会': 'China International Import Expo (CIIE)', '尼泊尔': 'Nepal', '缅甸': 'Myanmar', '泰国': 'Thailand', '中泰关系': 'China–Thailand Relations', '领事保护': 'Consular Protection', '旅游安全': 'Travel Safety', '入境费': 'Entry Fee', '旅游保险': 'Travel Insurance', '电信诈骗': 'Telecom Fraud', '中国游客': 'Chinese Tourists', '黄金周': 'Golden Week', '印尼': 'Indonesia', '寻根': 'Roots-Seeking', '口述史': 'Oral History',
    '难民': 'Refugees', '遣返': 'Repatriation', '国际法院': 'International Court of Justice', '军政府': 'Military Junta', '罗兴亚人': 'Rohingya', '五点共识': 'Five-Point Consensus', '东盟方式': 'ASEAN Way', '国际法': 'International Law', '庇护': 'Asylum', '抗议': 'Protest', '文化遗产': 'Cultural Heritage', '七夕': 'Qixi', '教育': 'Education', '留学': 'Study Abroad', '高等教育': 'Higher Education', '中国学生': 'Chinese Students', '文凭造假': 'Credential Fraud', '中文教育': 'Chinese-language Education', '学习危机': 'Learning Crisis',
    '环境': 'Environment', '烟霾': 'Haze', '空气污染': 'Air Pollution', '公共卫生': 'Public Health', '健康': 'Health', '环境治理': 'Environmental Governance', '客家': 'Hakka', '福建': 'Fujian', '韩国': 'South Korea', '三星': 'Samsung', '中国': 'China', '贸易': 'Trade', '榴莲': 'Durian', '地理标志': 'Geographical Indication', '植物检疫': 'Phytosanitary', '棕榈油': 'Palm Oil', '关税': 'Tariffs', '贸易逆差': 'Trade Deficit', '消费税': 'Excise Tax', '农产品': 'Agriculture', '农业': 'Agriculture', '美国': 'United States', '军事': 'Military', '金眼镜蛇': 'Cobra Gold', '侨乡': 'Qiaoxiang', '广东': 'Guangdong', '广州': 'Guangzhou', '暨南大学': 'Jinan University', '图书馆': 'Library', '族谱': 'Genealogy', '灾害': 'Disaster', '地震': 'Earthquake', '海啸': 'Tsunami',     'GDP': 'GDP', 'AI': 'AI', '出口': 'Exports', '一带一路': 'Belt and Road', '基础设施': 'Infrastructure', '铁路': 'Railway', '能源': 'Energy', '水电': 'Hydropower', '天然气': 'Natural Gas', '跨境烟霾': 'Transboundary Haze',
    '归侨': 'Returned Overseas Chinese', '离散记忆': 'Diaspora Memory', '南洋': 'Nanyang (Southeast Asia, old term)', '茶': 'Tea', 'RCEP': 'RCEP',
    '数据中心': 'Data Centre', '算力': 'Compute', '英伟达': 'Nvidia', '数字经济': 'Digital Economy', '数字化转型': 'Digital Transformation', '企业出海': 'Chinese Firms Going Global', '消费品牌': 'Consumer Brands', '侨智': 'Overseas Chinese Talent',     '中文': 'Chinese / Mandarin', '文化传承': 'Cultural Inheritance', '华文媒体': 'Chinese-Language Media', '代际传承': 'Generational Succession', '过境免签': 'Transit Visa-Free', '免签': 'Visa-Free', '周边外交': 'Peripheral Diplomacy', '人员往来': 'People-to-People Exchange', '海南': 'Hainan', '琼剧': 'Qiong Opera', '非物质文化遗产': 'Intangible Cultural Heritage', '海南自贸港': 'Hainan Free Trade Port', '海归': 'Returned Overseas Chinese', '招商引资': 'Investment Promotion',
    '浙江': 'Zhejiang', '青田': 'Qingtian', '柬埔寨': 'Cambodia', '中柬关系': 'China–Cambodia Relations', '老挝': 'Laos', '中老关系': 'China–Laos Relations', '中老铁路': 'China–Laos Railway', '侨贸': 'Qiaomao (Overseas-Chinese Trade)', '中印尼关系': 'China–Indonesia Relations', '全面战略伙伴': 'Comprehensive Strategic Partnership', '中越关系': 'China–Vietnam Relations', '矿物能源': 'Minerals & Energy', '投资': 'Investment', '跨境投资': 'Cross-Border Investment', '外国直接投资': 'Foreign Direct Investment', '亚洲开发银行': 'Asian Development Bank', '柔佛': 'Johor', '经济特区': 'Special Economic Zone', '经济外交': 'Economic Diplomacy',
    '侨交会': 'Overseas Chinese Entrepreneurs Fair', 'APEC': 'APEC', '亚太': 'Asia-Pacific', '经贸合作': 'Economic & Trade Cooperation', '泰南': 'Southern Thailand', '宵禁': 'Curfew', '分离主义': 'Separatism', '晶片': 'Chips', '无人机': 'Drones (UAVs)', '军民两用': 'Dual-Use', '安谋': 'Arm Holdings', '华文教育': 'Chinese-Medium Education', '人口贩运': 'Human Trafficking', '直播电商': 'Livestream Commerce', '电商': 'E-commerce', '中小企业': 'SMEs',
    '东南亚': 'Southeast Asia', '友岸外包': 'Friend-shoring', '原产地规则': 'Rules of Origin', '贸易协定': 'Trade Agreement', '二十国集团': 'G20', '转口贸易': 'Transshipment Trade', '全球治理': 'Global Governance', '东盟': 'ASEAN', '欧盟': 'European Union', '中美竞争': 'US–China Competition', '经济多元化': 'Economic Diversification', '侨社': 'Overseas Chinese Community', '侨团': 'Overseas Chinese Association', '侨汇': 'Remittances', '柬华理事总会': 'Cambodian Chinese Association', '印尼华裔总会': 'INTI (Indonesian Chinese Association)', '离散群体': 'Diaspora', '离散': 'Diaspora', '跨境治理': 'Cross-Border Governance',
    '口述史': 'Oral History', '潮籍': 'Teochew Origin', '侨批': 'Qiaopi (Overseas Chinese Remittance Letters)', '下南洋': 'Migration to Nanyang', '华语电影': 'Chinese-Language Cinema', '电影': 'Film', '影视': 'Film & Television', '文化': 'Culture', '中华文化': 'Chinese Culture', '文化交流': 'Cultural Exchange', '文化记忆': 'Cultural Memory', '身份认同': 'Identity', '软实力': 'Soft Power', '孔子学院': 'Confucius Institute', '孔子课堂': 'Confucius Classroom', '三语学校': 'Trilingual School', '日惹': 'Yogyakarta', '华文文学': 'Chinese-Language Literature', '马华文学': 'Mahua Literature',
    '民主行动党': 'Democratic Action Party (DAP)', '政治': 'Politics', '街头政治': 'Street Politics', '林明达': 'Sondhi Limthongkul', '黄衫军': 'Yellow Shirts', '宪政危机': 'Constitutional Crisis', '弹劾': 'Impeachment', '华人': 'Ethnic Chinese', '族群': 'Ethnicity', '选举': 'Elections', '议会门槛': 'Parliamentary Threshold', '宪法法院': 'Constitutional Court', '比例代表制': 'Proportional Representation', '政党政治': 'Party Politics',  '语言': 'Language', '青年': 'Youth', '青年交流': 'Youth Exchange', '青年侨胞': 'Young Overseas Chinese', '华裔新生代': 'New Generation of Chinese Descent',
    '澳大利亚': 'Australia', '法国': 'France', '稀土': 'Rare Earths', '钕磁铁': 'Neodymium Magnets', '餐饮': 'Food & Beverage', '科技': 'Technology', '制裁': 'Sanctions', '和平进程': 'Peace Process',
    '经济': 'Economy', '民生': 'Livelihood', '经济增长': 'Economic Growth', '中高收入国家': 'Upper-Middle-Income', '矿业': 'Mining', '镍': 'Nickel', '银行': 'Bank', '债券': 'Bond', '债务': 'Debt', '财政': 'Fiscal Policy', '央行': 'Central Bank', '行长': 'Governor', '利率': 'Interest Rate', '印尼盾': 'Indonesian Rupiah', '雅万高铁': 'Jakarta–Bandung HSR (Whoosh)', '债务重组': 'Debt Restructuring', '主权财富基金': 'Sovereign Wealth Fund', '货币政策': 'Monetary Policy',
    '意大利': 'Italy', '日本': 'Japan', '汽车': 'Automotive', '自动化': 'Automation', '就业': 'Employment', '淡马锡': 'Temasek', '并购基金': 'Buyout Fund', '医疗健康': 'Healthcare', '经济安全': 'Economic Security',
    '小马科斯': 'Marcos Jr.', '普拉博沃': 'Prabowo', '内阁改组': 'Cabinet Reshuffle', '罗兴亚': 'Rohingya', '中菲关系': 'China–Philippines Relations', '中印尼': 'China–Indonesia', '国际关系': 'International Relations', '安全化': 'Securitisation',
    '侨务工作': 'Diaspora Affairs Work', '侨务政策': 'Diaspora Policy', '中国侨网': 'China Qiaowang', '软实力': 'Soft Power', '妈祖': 'Mazu', '巴西': 'Brazil', '气象预警': 'Weather Early Warning', '早期预警': 'Early Warning', '侨商': 'Overseas Chinese Merchant', '平陆运河': 'Pinglu Canal', '中国—东盟': 'China–ASEAN', '广西': 'Guangxi', '南宁': 'Nanning', '科技合作': 'Science & Technology Cooperation', '卫星': 'Satellite', '商业航天': 'Commercial Space', '电子产业': 'Electronics Industry', '外商直接投资': 'Foreign Direct Investment', '社会保障': 'Social Security', '劳动力': 'Labour Force', '人口老龄化': 'Population Ageing', '人才': 'Talent', '创新创业': 'Innovation & Entrepreneurship',     '云南': 'Yunnan', '澜湄合作': 'Lancang–Mekong Cooperation',
    '咖啡': 'Coffee', '罗布斯塔': 'Robusta', '资本市场': 'Capital Market', '首次公开募股': 'IPO', '交易所': 'Exchange', '燃料补贴': 'Fuel Subsidy', '财政赤字': 'Fiscal Deficit', '社会稳定': 'Social Stability',     '生活成本': 'Cost of Living', '小微融资': 'Microfinance', '航天': 'Space', '不结盟': 'Non-alignment', '海上安全': 'Maritime Security', '能源安全': 'Energy Security', '走私': 'Smuggling', '毒品': 'Narcotics', '跨国犯罪': 'Transnational Crime',
    '南非': 'South Africa', '武术': 'Martial Arts', '中南关系': 'China–South Africa Relations', '文化走出去': 'Cultural Going-Out', '中医': 'Traditional Chinese Medicine', '慈善': 'Charity', '非洲': 'Africa',
    '世卫组织': 'WHO', '全球南方': 'Global South', '多边主义': 'Multilateralism', '东南亚外交': 'Southeast Asian Diplomacy', '联合国': 'United Nations', '中美竞争': 'US–China Competition', '云计算': 'Cloud Computing', '技术': 'Technology',
    '贫困': 'Poverty', '童工': 'Child Labour', '人权': 'Human Rights', '名人政治': 'Celebrity Politics', '社会治理': 'Social Governance', '外交': 'Diplomacy', '国企': 'State-Owned Enterprise', '国有企业': 'State-Owned Enterprise', '华为': 'Huawei', '技术自主': 'Technological Autonomy', '出口管制': 'Export Control', '海底光缆': 'Submarine Cable', '海洋科研': 'Marine Scientific Research', '巴士海峡': 'Bashi Channel', '数字基础设施': 'Digital Infrastructure', '数字主权': 'Digital Sovereignty', '社区': 'Community', '厄尔尼诺': 'El Niño', '粮食安全': 'Food Security', '水稻': 'Rice Farming',
    '高温': 'Extreme Heat', '劳工': 'Labour', '热浪': 'Heatwave', '职业健康': 'Occupational Health', '原住民': 'Indigenous Peoples', '土地权': 'Land Rights', '土地法': 'Land Law', '土地征收': 'Land Expropriation', '女性': 'Women',
    '香港': 'Hong Kong', '商业地产': 'Commercial Property', '资本流动': 'Capital Flows', '民族主义': 'Nationalism', '资源民族主义': 'Resource Nationalism', '消费': 'Consumption', '房地产': 'Real Estate', '住房': 'Housing', '城市化': 'Urbanisation', '中国买家': 'Chinese Buyers', '第二家园': 'Malaysia My Second Home',
    '药物监管': 'Drug Regulation', '社交媒体': 'Social Media', '平台责任': 'Platform Liability', '内容监管': 'Content Moderation', '新媒体': 'New Media', '短视频': 'Short Video', '胞波': 'Paukphaw', '民心相通': 'People-to-people Bonds', '中缅关系': 'China–Myanmar Relations',
    '电子垃圾': 'E-waste', '循环经济': 'Circular Economy', '环境政策': 'Environmental Policy', '世界银行': 'World Bank', '中等收入陷阱': 'Middle-Income Trap', '产业升级': 'Industrial Upgrading', '金融': 'Finance', '全球环境基金': 'Global Environment Fund', '联合国开发计划署': 'UNDP',
    '安全': 'Security', '反洗钱': 'Anti-Money Laundering', '领事保护': 'Consular Protection', '心理健康': 'Mental Health', '食品工业': 'Food Industry', '外商直接投资': 'Foreign Direct Investment', '信用评级': 'Credit Rating', '改革': 'Reform',     '银发经济': 'Silver Economy', '医疗旅游': 'Medical Tourism', '养老': 'Elderly Care', '政商关系': 'Business–Politics Nexus', '总统顾问': 'Presidential Advisory Council', '寡头': 'Oligarchy', '汇率': 'Exchange Rate', '美元': 'US Dollar', '创意经济': 'Creative Economy', '中产阶级': 'Middle Class', '通货膨胀': 'Inflation',     '网络博彩': 'Online Gambling', '枪支管制': 'Gun Control', '公共安全': 'Public Safety',
    '中东': 'Middle East', '沙特': 'Saudi Arabia', '石油': 'Oil', '补贴': 'Subsidy', '电力': 'Electricity', '能源转型': 'Energy Transition', '液化天然气': 'LNG',
    '保山': 'Baoshan', '黄循财': 'Lawrence Wong', '数码经济': 'Digital Economy', '纺织业': 'Textile Industry', '军售': 'Arms Sales', '战斗机': 'Fighter Jets', '国防': 'Defence', '空军': 'Air Force', '国防现代化': 'Defense Modernization', '飞行安全': 'Aviation Safety',
    '股市': 'Stock Market', '外资': 'Foreign Capital', '治理': 'Governance',
    '反对党': 'Opposition', '安华': 'Anwar Ibrahim', '资产没收': 'Asset Forfeiture', '反腐败': 'Anti-Corruption', '税收犯罪': 'Tax Crimes', '法治': 'Rule of Law', '金融中心': 'Financial Hub', '渔业': 'Fisheries', '政府采购': 'Government Procurement', '劳工权益': 'Labour Rights', '零工经济': 'Gig Economy', '平台经济': 'Platform Economy', '养老金': 'Pensions'
  , '生物燃料': 'Biofuels', '生物柴油': 'Biodiesel', '乙醇汽油': 'Ethanol Blends', '汽车产业': 'Automotive Industry'
  , '充电设施': 'Charging Infrastructure', '排放': 'Emissions', '智慧农业': 'Smart Agriculture', '动物保健': 'Animal Health', '产业对接平台': 'Industrial Matchmaking Platform'
  , '林火': 'Wildfires', '泥炭地': 'Peatland', '生态修复': 'Ecological Restoration', '生物多样性': 'Biodiversity'
  , '首席投资官': 'Chief Investment Officer', '幸存者偏差': 'Survivorship Bias'
  , '波音': 'Boeing', '宽体机': 'Widebody Aircraft', '富国岛': 'Phu Quoc', '太阳集团': 'Sun Group'
  , '谅解备忘录': 'Memorandum of Understanding', '达南塔拉': 'Danantara'
  , '少林功夫': 'Shaolin Kung Fu'
  , '废金属': 'Scrap Metal'
  , '龙狮': 'Dragon & Lion Dance', '民俗': 'Folk Custom', '竞技体育': 'Competitive Sports'
  , '酒类': 'Alcohol', '预调酒': 'Ready-to-Drink (RTD)'
  , '供给冲击': 'Supply Shock', '比索': 'Peso', '免费营养餐': 'Free Nutritious Meals', '能源补贴': 'Energy Subsidies', '公共财政': 'Public Finance'
  , '文化寻根': 'Cultural Root-Seeking', '工资': 'Wages', '努山塔拉': 'Nusantara', '重阳节': 'Chongyang Festival', '生育率': 'Fertility Rate', '电动车': 'Electric Vehicle (EV)', '美菲': 'US–Philippines', '自贸协定': 'FTA', '人口': 'Population', '自贸区': 'Free Trade Zone', '昌明经济': 'Ekonomi Madani', '中国汽车': 'Chinese Carmakers', '电池': 'Battery', '宗亲会': 'Clan Association', '宗族': 'Clan Kinship', '槟城': 'Penang', '姓氏桥': 'Clan Jetties', '组屋': 'HDB Flats', '侨资': 'Qiao Capital', '迁都': 'Capital Relocation', '基建': 'Infrastructure', '台湾': 'Taiwan', '印刷电路板': 'Printed Circuit Board', '可再生能源': 'Renewable Energy', '土耳其': 'Turkey', '卡塔尔': 'Qatar', '巴基斯坦': 'Pakistan', '战略自主': 'Strategic Autonomy', '战略选择权': 'Strategic Optionality', '军工': 'Defence Industry', '美东盟关系': 'US–ASEAN Relations', '防务合作': 'Defence Cooperation', '印太战略': 'Indo-Pacific Strategy', '东盟中心性': 'ASEAN Centrality', '签证': 'Visa', '跨境电商': 'Cross-Border E-commerce', '谷歌': 'Google', '外商投资': 'Foreign Investment', '清洁能源': 'Clean Energy', '太阳能': 'Solar Power', '数字银行': 'Digital Banking', '腾讯': 'Tencent', '普惠金融': 'Financial Inclusion', '冷链': 'Cold Chain', '食品': 'Food', '初创企业': 'Startups', '石油储备': 'Oil Reserves', '票券制度': 'Ticket System', '东亚峰会': 'East Asia Summit', '网络诈骗': 'Online Scams', '代持购房': 'Nominee Property Ownership', '网络安全': 'Cybersecurity', '数据泄露': 'Data Breach', '蓝色经济': 'Blue Economy', '海岸警卫队': 'Coast Guard', '航行自由': 'Freedom of Navigation', '国防工业': 'Defence Industry', '军购': 'Arms Procurement', '最不发达国家': 'Least Developed Country', '贸易优惠': 'Trade Preferences', '公共债务': 'Public Debt', '发展援助': 'Development Aid', '共同开发': 'Joint Development', '纳土纳': 'Natuna', '麻将': 'Mahjong', '雅加达': 'Jakarta', '跨族群': 'Cross-Ethnic', '云壤港': 'Ream Port', '军事演习': 'Military Exercise', '安达曼海': 'Andaman Sea', '新柔地铁': 'RTS Link', '一地两检': 'Co-located Border Checks', '阿联酋': 'United Arab Emirates', '跨太平洋伙伴关系协定': 'CPTPP', '贸易规则': 'Trade Rules', '海上风电': 'Offshore Wind', '明阳智能': 'Mingyang Smart Energy', '台风': 'Typhoon', '房车': 'Recreational Vehicles', '木材': 'Timber', '墨西哥': 'Mexico', '维纳迅驰': 'VinFast', '亚航': 'AirAsia', '碳附加费': 'Carbon Surcharge', '碳抵消': 'Carbon Offsetting', '可持续航空燃料': 'Sustainable Aviation Fuel', '国际民航组织': 'ICAO', '南华早报': 'South China Morning Post', '商业叙事': 'Business Narrative', '摩萨德': 'Mossad', '情报机构': 'Intelligence Agency', '巴勒斯坦': 'Palestine', '友谊关': 'Friendship Pass', '智慧口岸': 'Smart Border Gate', '通关便利化': 'Trade Facilitation', '柴油补贴': 'Diesel Subsidy', '补贴改革': 'Subsidy Reform', '宗教组织': 'Religious Organisations', '执法': 'Law Enforcement', '东海岸铁路': 'East Coast Rail Link', '马六甲海峡': 'Strait of Malacca', '区域互联互通': 'Regional Connectivity', '原产地证书': 'Certificate of Origin', '制度型开放': 'Institutional Opening-Up', '贸易便利化': 'Trade Facilitation', '单一窗口': 'Single Window', '皮卡': 'Pickup Trucks', '产业韧性': 'Industrial Resilience', '团结政府': 'Unity Government', '信任与供应协议': 'Confidence and Supply Agreement', '副首相': 'Deputy Prime Minister'
  , '乡村振兴': 'Rural Revitalization', '金柚': 'Golden Pomelo', '农文旅': 'Agri-Culture-Tourism Integration', '集体经济': 'Village Collective Economy', '便利超市': 'Convenience Mart', '午夜经济': 'Midnight Economy', '最低工资': 'Minimum Wage'
  , '侨领': 'Overseas Chinese Community Leader'
  , '晶圆制造': 'Wafer Fabrication', '封装测试': 'Assembly, Testing and Packaging'
  , '离岸架构': 'Offshore Structuring', '苏禄苏丹国': 'Sultanate of Sulu', '无国籍': 'Statelessness', '冬令营': 'Winter Camp'
  , '正大集团': 'CP Group', '虚拟银行': 'Virtual Bank', '关联交易': 'Related-Party Transaction', '中小股东': 'Minority Shareholders', '业务隔离': 'Ring-Fencing'
  , '7-Eleven': '7-Eleven', '消费者抵制': 'Consumer Boycott', '特许经营': 'Franchising', '边境冲突': 'Border Conflict'
  , '医疗保障': 'Healthcare Coverage', '全民医保': 'Universal Health Coverage', '自付费用': 'Out-of-Pocket Spending', '非正规经济': 'Informal Economy', '涉侨遗存': 'Diaspora Heritage', '活化利用': 'Adaptive Reuse'
  , '比亚迪': 'BYD', '技术授权': 'Technology Licensing'
  , '教育政策': 'Education Policy', '独中统考': 'Unified Examination Certificate (UEC)', '薪资差距': 'Wage Gap'
  , '佐科': 'Jokowi', '吉布兰': 'Gibran Rakabuming Raka', '印尼团结党': 'Indonesian Solidarity Party (PSI)', '副总统': 'Vice Presidency', '政治家族': 'Political Dynasty', '叛国罪': 'Treason', '协商一致': 'Consensus Decision-Making (Musyawarah Mufakat)', '执政联盟': 'Ruling Coalition'
  , '方言': 'Dialects', '华语': 'Mandarin', '文化政策': 'Cultural Policy', '薪酬': 'Public Sector Pay', '跨境污染': 'Transboundary Pollution', '公积金': 'Central Provident Fund'
  , '巴厘岛': 'Bali', '过度旅游': 'Overtourism', '旅游承载力': 'Tourism Carrying Capacity', '旅游税': 'Tourism Levy', '旅游年': 'Visit Malaysia Year', '教育旅游': 'Education Tourism', '客源市场': 'Source Markets', '承载力': 'Carrying Capacity'
  , '搜索引擎': 'Search Engine', '数字平台': 'Digital Platform', '电子收费': 'Electronic Toll Collection', '数据合规': 'Data Compliance'
  , '污染者付费': 'Polluter Pays', '区域合作': 'Regional Cooperation'
  , '信息公开': 'Information Disclosure', '砷污染': 'Arsenic Contamination', '公民监测': 'Citizen Monitoring'
  , '中文+': 'Chinese Plus', '职业教育': 'Vocational Education'
  , '非税国家收入': 'Non-Tax State Revenue', '特许权使用费': 'Royalty', '法律确定性': 'Legal Certainty'
  , '宗教多元主义': 'Religious Pluralism', '社团登记': 'Mass Organisation Registration', '华裔少数族群': 'Ethnic Chinese Minority'
  , '平台佣金': 'Platform Commission', '国营平台': 'State-Run Platform', '强迫劳动': 'Forced Labour'
  , '网络犯罪': 'Cybercrime', '深度伪造': 'Deepfakes'
  , '浮动核电': 'Floating Nuclear Power', '哈马黑拉': 'Halmahera', '自备电厂': 'Captive Power Plant'
  , '饮食文化': 'Culinary Heritage', '米其林': 'Michelin Guide'
  , '关键基础设施': 'Critical Infrastructure', '铜价': 'Copper Prices', '国家战略项目': 'National Strategic Project'
  , '新山': 'Johor Bahru', '跨境交通': 'Cross-Border Transport', '公共交通': 'Public Transport', '德士': 'Taxis', '通勤': 'Commuting', '准证费': 'Permit Fee', '配额': 'Quotas', '监管套利': 'Regulatory Arbitrage', '燃油价格': 'Fuel Prices', '家庭债务': 'Household Debt', '高利贷': 'Loan Sharking', '先买后付': 'Buy Now, Pay Later'};
  function tagI18n(t) { return LANG === 'en' ? (TAG_I18N[t] || t) : t; }

  // 按语言取文章字段（英文模式优先 a.en[field]）
  function af(a, field) {
    if (LANG === 'en' && a.en && a.en[field] != null) return a.en[field];
    return a[field];
  }
  // 分类标签统一按中文 category + TAG_I18N 翻译，避免 a.en.category 不一致导致英文首页拆出重复板块
  function categoryLabel(a) {
    var c = a.category || '';
    return LANG === 'en' ? (TAG_I18N[c] || c) : c;
  }
  function authorName() { return LANG === 'en' ? 'Xie Chang' : '谢畅'; }

  // 日期格式化
  function formatDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return iso || '';
    if (LANG === 'en') {
      var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return months[parseInt(m[2], 10) - 1] + ' ' + parseInt(m[3], 10) + ', ' + m[1];
    }
    return parseInt(m[1], 10) + '年' + parseInt(m[2], 10) + '月' + parseInt(m[3], 10) + '日';
  }
  function formatDateShort(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? (m[1] + '.' + m[2] + '.' + m[3]) : (iso || '');
  }
  function readingLabel(min) {
    return LANG === 'en' ? (min + ' min read') : (min + ' 分钟阅读');
  }

  // 文章 md 文件路径
  function articleFile(a) { return a.file || ('articles/' + a.slug + '.md'); }

  function getQuery(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1]) : null;
  }

  // Markdown 渲染（带安全清洗）
  function renderMarkdown(md) {
    if (typeof marked === 'undefined') return '<p style="color:#a00">Markdown library not loaded.</p>';
    marked.setOptions({ breaks: true, gfm: true });
    var html = marked.parse(md);
    if (typeof DOMPurify !== 'undefined') html = DOMPurify.sanitize(html, { ADD_ATTR: ['target'] });
    return html;
  }
  // 中英分隔：md 内用独占一行的 ===EN=== 分隔，前为中文后为英文
  // 页面 hero 已展示文章标题，正文内去掉第一个 h1，避免重复
  function splitMd(md) {
    var idx = md.search(/\n===EN===\s*\n/);
    var raw;
    if (idx < 0) raw = md;
    else raw = LANG === 'en' ? md.slice(idx).replace(/^\s*===EN===\s*\n/, '') : md.slice(0, idx);
    return raw.replace(/^\s*#\s+[^\n]+\n*/, '');
  }

  /* ---------- 加载动画（sea-daily 风格：三柱均衡器） ---------- */
  var _pageLoaderCount = 0;
  function showPageLoader() {
    var el = $('#seaPageLoader');
    if (!el) return;
    _pageLoaderCount++;
    el.classList.remove('is-done');
  }
  function hidePageLoader() {
    var el = $('#seaPageLoader');
    if (!el) return;
    _pageLoaderCount = Math.max(0, _pageLoaderCount - 1);
    if (_pageLoaderCount === 0) el.classList.add('is-done');
  }
  function setPageLoaderDone() {
    _pageLoaderCount = 0;
    var el = $('#seaPageLoader');
    if (el) el.classList.add('is-done');
  }

  function loaderHtml() {
    return '<div class="sea-loader" role="status" aria-label="' + (LANG === 'en' ? 'Loading' : '加载中') + '"><span class="sea-loader__bar"></span><span class="sea-loader__bar"></span><span class="sea-loader__bar"></span></div>';
  }
  function showInlineLoader(container) {
    if (typeof container === 'string') container = $(container);
    if (!container) return;
    if (container.querySelector('.sea-loader--inline')) return;
    var wrap = document.createElement('div');
    wrap.className = 'sea-loader--inline';
    wrap.innerHTML = loaderHtml();
    container.appendChild(wrap);
  }
  function hideInlineLoader(container) {
    if (typeof container === 'string') container = $(container);
    if (!container) return;
    var loader = container.querySelector('.sea-loader--inline');
    if (loader) loader.remove();
  }

  /* ---------- 数据加载（带缓存） ---------- */
  var _articlesCache = null;
  function loadArticles() {
    if (_articlesCache) return Promise.resolve(_articlesCache);
    showPageLoader();
    return fetch('data/articles.json')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (list) {
        list.sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
        _articlesCache = list;
        return list;
      })
      .finally(function () { hidePageLoader(); });
  }
  function loadMarkdown(a) {
    return fetch(articleFile(a)).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status); return r.text();
    });
  }

  /* ---------- 静态文本双语切换 ---------- */
  function applyLang() {
    document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : 'en';
    $$('[data-zh]').forEach(function (el) {
      var v = el.getAttribute('data-' + LANG) || el.getAttribute('data-zh') || '';
      if (/<[a-z!/]/i.test(v)) el.innerHTML = v; else el.textContent = v;
    });
    // 属性级双语（placeholder / aria-label / alt / title 等）：
    // 任意 data-zh-<attr> 均按当前语言写入同名属性，如 data-zh-aria-label → aria-label
    $$('*').forEach(function (el) {
      if (!el || !el.attributes) return;
      for (var i = 0; i < el.attributes.length; i++) {
        var m = /^data-zh-([a-z-]+)$/.exec(el.attributes[i].name);
        if (!m) continue;
        var attr = m[1];
        var v = el.getAttribute('data-' + LANG + '-' + attr) || el.getAttribute('data-zh-' + attr) || '';
        if (v) el.setAttribute(attr, v);
      }
    });
    // SEO 元信息双语：meta[name="description"] 与 og:* 的 content 随语言切换
    $$('meta[name="description"], meta[property^="og:"]').forEach(function (meta) {
      var v = meta.getAttribute('data-' + LANG) || meta.getAttribute('data-zh') || '';
      if (v) meta.setAttribute('content', v);
    });
    $$('.lang-switch button').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.lang === LANG);
    });
  }

  /* ---------- SEO：canonical / og:url / og:image ----------
     站点同时部署在多个域（CloudStudio 沙箱 + Vercel），且沙箱域名可能被平台轮换，
     因此改为运行时按当前访问地址自指生成，避免硬编码 canonical 指向失效或他人的站点。 */
  function initSeoMeta() {
    // 含 query：article.html?slug=xxx 的 canonical 应指向具体文章，而非列表页
    var base = location.origin + location.pathname + location.search;
    var link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    link.setAttribute('href', base);
    document.head.appendChild(link);

    var ogUrl = $('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', base);

    var ogImg = $('meta[property="og:image"]');
    if (ogImg) ogImg.setAttribute('content', location.origin + '/images/singapore-marina-bay.jpg');
  }
  function initLangSwitch() {
    var box = $('#langSwitch');
    if (!box) return;
    $$('button', box).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var l = btn.dataset.lang;
        if (l === LANG) return;
        LANG = l;
        try { localStorage.setItem('sea-lang', l); } catch (e) {}
        // 状态从 URL 恢复，reload 保证动态内容按新语言重渲染
        location.reload();
      });
    });
  }

  /* ---------- 通用：移动端导航折叠 ---------- */
  function initNavToggle() {
    var btn = $('#navToggle'), nav = $('#nav');
    if (!btn || !nav) return;
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    // 移动端点击 nav 链接时自动关闭菜单，避免菜单残留展开
    $$('a', nav).forEach(function (a) {
      a.addEventListener('click', function () {
        if (nav.classList.contains('is-open')) {
          nav.classList.remove('is-open');
          btn.setAttribute('aria-expanded', 'false');
        }
      });
    });
  }

  /* ---------- 通用：订阅表单 ---------- */
  function initSubscribe() {
    var form = $('#subscribeForm'), msg = $('#subscribeMsg');
    if (!form || !msg) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = form.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        msg.textContent = LANG === 'en' ? 'Please enter a valid email.' : '请输入有效的邮箱地址。';
        msg.style.color = '#d97734'; return;
      }
      msg.style.color = '';
      msg.textContent = LANG === 'en' ? 'Thanks for subscribing!' : '感谢订阅！我们会在每周一封送出。';
      form.reset();
    });
  }

  /* ============================================================
   * 首页
   * ============================================================ */
  function initHome() {
    if (!$('#carouselTrack')) return;
    showPageLoader();
    showInlineLoader('#carouselTrack');
    showInlineLoader('#latestList');
    showInlineLoader('#rankingList');
    showInlineLoader('#categorySections');
    loadArticles()
      .then(function (list) {
        renderCarousel(list.slice(0, 5)); // 精选 hero 轮播：全站最新发布的 5 篇
        renderLatest(list.slice(0, 3)); // 最新文章板块：仅展示全站最新发布的前 3 篇（list 已按 date 倒序）
        renderRanking(list);
        renderCategorySections(list);
        initShareWidgets(); // 数据专题卡片等静态区块的微信/微博分享按钮
      })
      .catch(function (err) {
        console.error('load articles failed:', err);
        var lb = $('#latestList');
        if (lb) lb.innerHTML = '<div class="empty"><div class="empty__emoji">📭</div>' +
          (LANG === 'en' ? 'Failed to load. Serve via a local HTTP server (python3 -m http.server).' : '文章加载失败，请通过本地服务器访问。') + '</div>';
      })
      .finally(function () {
        hidePageLoader();
        hideInlineLoader('#carouselTrack');
        hideInlineLoader('#latestList');
        hideInlineLoader('#rankingList');
        hideInlineLoader('#categorySections');
        scrollToHash(); // 内容注入后重新定位 hash 锚点（修复首次点击不跳转）
      });
  }

  function renderCarousel(featured) {
    var track = $('#carouselTrack'), dotsBox = $('#carouselDots');
    if (!track) return;
    if (!featured.length) {
      track.innerHTML = '<div class="slide slide--a"><div class="slide__overlay"></div><div class="slide__content"><div class="slide__title">' + (LANG === 'en' ? 'No featured' : '暂无精选') + '</div></div></div>';
      return;
    }
    var slideClasses = ['slide--a', 'slide--b', 'slide--c'];
    track.innerHTML = featured.map(function (a, i) {
      var bg = a.image ? ('style="background-image:url(' + escapeHtml(assetUrl(a.image)) + ');"') : '';
      return '' +
        '<div class="slide ' + slideClasses[i % 3] + '" ' + bg + '>' +
          '<div class="slide__overlay"></div>' +
          '<div class="slide__content">' +
            '<span class="slide__cat">' + escapeHtml(categoryLabel(a)) + '</span>' +
            '<h2 class="slide__title"><a href="article.html?slug=' + encodeURIComponent(a.slug) + '">' + escapeHtml(af(a, 'title')) + '</a></h2>' +
            '<div class="slide__meta">' + formatDate(a.date) + ' · ' + readingLabel(a.readingTime || 5) + ' · <a href="article.html?slug=' + encodeURIComponent(a.slug) + '">' + (LANG === 'en' ? 'Read full →' : '阅读全文 →') + '</a></div>' +
          '</div>' +
        '</div>';
    }).join('');

    dotsBox.innerHTML = featured.map(function (_, i) {
      return '<button class="carousel__dot' + (i === 0 ? ' is-active' : '') + '" data-i="' + i + '" aria-label="' + (i + 1) + '"></button>';
    }).join('');

    var idx = 0, total = featured.length;
    function go(i) {
      idx = (i + total) % total;
      track.style.transform = 'translateX(-' + (idx * 100) + '%)';
      $$('.carousel__dot', dotsBox).forEach(function (d, di) { d.classList.toggle('is-active', di === idx); });
    }
    $('#carouselPrev').addEventListener('click', function () { go(idx - 1); resetTimer(); });
    $('#carouselNext').addEventListener('click', function () { go(idx + 1); resetTimer(); });
    $$('.carousel__dot', dotsBox).forEach(function (d) {
      d.addEventListener('click', function () { go(parseInt(d.dataset.i, 10)); resetTimer(); });
    });
    var timer = null;
    function startTimer() { timer = setInterval(function () { go(idx + 1); }, 5000); }
    function resetTimer() { clearInterval(timer); startTimer(); }
    var carousel = $('#carousel');
    carousel.addEventListener('mouseenter', function () { clearInterval(timer); });
    carousel.addEventListener('mouseleave', startTimer);
    startTimer();
  }

  function renderLatest(list) {
    var box = $('#latestList'); if (!box) return;
    box.innerHTML = list.map(function (a, i) { return articleCardHtml(a, (i % 5) + 1); }).join('');
  }

  function renderRanking(list) {
    var box = $('#rankingList'); if (!box) return;
    box.innerHTML = list.slice(0, 5).map(function (a, i) {
      return '<div class="ranking__item"><div class="ranking__num">' + (i + 1) + '</div><div class="ranking__body">' +
        '<h4 class="ranking__name"><a href="article.html?slug=' + encodeURIComponent(a.slug) + '">' + escapeHtml(af(a, 'title')) + '</a></h4>' +
        '<div class="ranking__date">' + formatDateShort(a.date) + '</div></div></div>';
    }).join('');
  }

  // 分享平台 SVG 图标（inline，统一尺寸与视觉风格）
  // 微信：双气泡轮廓（品牌绿 #07C160）；微博：眼睛+瞳孔轮廓（品牌红 #E6162D）
  var ICON_WECHAT = '<svg class="share-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M9 3.5C5.1 3.5 2 6.1 2 9.4c0 2 1.2 3.8 3.1 4.9-.2.7-.5 1.8-.7 2.5.9-.4 1.9-.9 2.5-1.3.8.2 1.6.3 2.4.3 4 0 7.1-2.6 7.1-5.9S13 3.5 9 3.5Z"/><path fill="currentColor" d="M16.5 11c-2.6 0-4.7 1.7-4.7 3.8 0 2.1 2.1 3.8 4.7 3.8.5 0 1-.06 1.5-.17.6.4 1.4.8 2.1 1-.2-.6-.4-1.5-.5-2.1.9-.9 1.4-2 1.4-3.5 0-2.1-2.1-3.8-4.5-3.8Z"/></svg>';
  var ICON_WEIBO = '<svg class="share-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="M2.5 12.2c2.6-4 6.4-6.3 9.5-6.3s6.9 2.3 9.5 6.3c-2.6 4-6.4 6.3-9.5 6.3s-6.9-2.3-9.5-6.3Zm9.5-3.1a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2Z"/></svg>';

  function shareBarHtml(url, title) {
    var text = encodeURIComponent(title + ' · Southeast Asia Watch');
    var u = encodeURIComponent(url);
    var wechatLabel = LANG === 'en' ? 'WeChat' : '微信';
    var weiboLabel = LANG === 'en' ? 'Weibo' : '微博';
    var mailLabel = LANG === 'en' ? 'Email' : '邮件';
    return '<div class="article-card__share">' +
      '<a href="https://twitter.com/intent/tweet?text=' + text + '&url=' + u + '" target="_blank" rel="noopener" title="X">𝕏</a>' +
      '<a href="https://www.facebook.com/sharer/sharer.php?u=' + u + '" target="_blank" rel="noopener" title="Facebook">f</a>' +
      '<a href="mailto:?subject=' + text + '&body=' + encodeURIComponent('Recommended: ') + u + '" title="' + mailLabel + '">✉</a>' +
      '<button type="button" class="share-wechat" data-share-url="' + escapeHtml(url) + '" data-share-title="' + escapeHtml(title) + '" title="' + wechatLabel + '">' + ICON_WECHAT + '</button>' +
      '<a href="https://service.weibo.com/share/share.php?url=' + u + '&title=' + text + '" target="_blank" rel="noopener" class="share-weibo" title="' + weiboLabel + '">' + ICON_WEIBO + '</a>' +
    '</div>';
  }

  function articleCardHtml(a, coverSeed) {
    var coverClass = a.image ? 'has-image' : ('article-card__cover--' + (((coverSeed || 1) - 1) % 5 + 1));
    var coverImg = a.image ? ('<img class="cover__img" src="' + escapeHtml(assetUrl(a.image)) + '" alt="" decoding="async" onerror="this.style.display=\'none\'">') : '';
    var share = shareLinks(a);
    return '' +
      '<article class="article-card">' +
        '<a class="article-card__cover ' + coverClass + '" href="article.html?slug=' + encodeURIComponent(a.slug) + '" aria-label="' + escapeHtml(af(a, 'title')) + '">' +
          coverImg +
          '<span class="cover__tag">' + escapeHtml(af(a, 'country') || categoryLabel(a)) + '</span>' +
        '</a>' +
        '<div class="article-card__body">' +
          shareBarHtml(share.url, af(a, 'title')) +
          '<div class="article-card__cat">' + escapeHtml(categoryLabel(a)) + '</div>' +
          '<h3 class="article-card__title"><a href="article.html?slug=' + encodeURIComponent(a.slug) + '">' + escapeHtml(af(a, 'title')) + '</a></h3>' +
          '<p class="article-card__excerpt">' + escapeHtml(af(a, 'summary') || af(a, 'subtitle') || '') + '</p>' +
          '<div class="article-card__meta">' +
            '<span class="author">' + escapeHtml(authorName()) + '</span>' +
            '<span>' + formatDate(a.date) + '</span>' +
            '<span>' + readingLabel(a.readingTime || 5) + '</span>' +
          '</div>' +
        '</div>' +
      '</article>';
  }

  function renderCategorySections(list) {
    var box = $('#categorySections'); if (!box) return;
    // 统一按中文 category 分组，再用 categoryLabel 翻译标题，避免 a.en.category 不一致拆出重复板块
    var groups = {};
    list.forEach(function (a) { var c = a.category || ''; if (c) (groups[c] = groups[c] || []).push(a); });
    var order = ['华侨华人', '地缘政治', '经济产业', '气候变化', '社会文化'];
    var cats = Object.keys(groups).sort(function (x, y) {
      var ix = order.indexOf(x), iy = order.indexOf(y);
      return (ix < 0 ? 99 : ix) - (iy < 0 ? 99 : iy);
    });
    var html = '';
    cats.forEach(function (cat, ci) {
      // 每个板块仅展示该分类下最新发布的前三篇
      var items = groups[cat].slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
      var top3 = items.slice(0, 3);
      var top5 = items.slice(0, 5); // 本分类热读侧栏：最多展示 5 篇
      var isAlt = ci % 2 === 1;
      html += '<section class="section' + (isAlt ? ' section--alt' : '') + '"><div class="container">';
      html += '<div class="section__head"><h2 class="section__title">' + escapeHtml(categoryLabel({category: cat})) + '</h2><a class="section__more" href="tags.html?tag=' + encodeURIComponent(cat) + '">' + (LANG === 'en' ? 'View all →' : '查看全部 →') + '</a></div>';
      html += '<div class="cat-grid"><div class="article-list">';
      top3.forEach(function (a, i) { html += articleCardHtml(a, ci * 10 + i + 1); });
      html += '</div><aside class="ranking"><h3 class="ranking__title">' + (LANG === 'en' ? 'Top in section' : '本分类热读') + '</h3><div>';
      top5.forEach(function (a, i) {
        html += '<div class="ranking__item"><div class="ranking__num">' + (i + 1) + '</div><div class="ranking__body"><h4 class="ranking__name"><a href="article.html?slug=' + encodeURIComponent(a.slug) + '">' + escapeHtml(af(a, 'title')) + '</a></h4><div class="ranking__date">' + formatDateShort(a.date) + '</div></div></div>';
      });
      html += '</div></aside></div></div></section>';
    });
    box.innerHTML = html;
  }

  /* ============================================================
   * 文章详情
   * ============================================================ */
  function initArticle() {
    if (!$('#articleTitle')) return;
    var slug = getQuery('slug');
    if (!slug) {
      setPageLoaderDone();
      $('#articleTitle').textContent = LANG === 'en' ? 'No article specified' : '未指定文章';
      $('#articleBody').innerHTML = '<div class="empty"><div class="empty__emoji">🔍</div>' +
        (LANG === 'en' ? 'Pick an article from the ' : '请从') + '<a href="index.html">' + (LANG === 'en' ? 'home page' : '首页') + '</a>' + (LANG === 'en' ? '.' : '选择一篇文章。') + '</div>';
      return;
    }
    showPageLoader();
    showInlineLoader('#articleBody');
    loadArticles()
      .then(function (list) {
        var idx = list.findIndex(function (a) { return a.slug === slug; });
        if (idx < 0) throw new Error('Article not found: ' + slug);
        var a = list[idx];
        document.title = af(a, 'title') + ' · ' + (LANG === 'en' ? 'Southeast Asia Watch' : '东南亚观察');
        var summaryText = af(a, 'summary') || af(a, 'subtitle') || '';
        var descMeta = document.querySelector('meta[name="description"]');
        if (descMeta) descMeta.setAttribute('content', summaryText);
        // 社交分享卡片同步为该文章标题/摘要/配图
        var ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle) ogTitle.setAttribute('content', af(a, 'title'));
        var ogDesc = document.querySelector('meta[property="og:description"]');
        if (ogDesc) ogDesc.setAttribute('content', summaryText);
        if (a.image) {
          var ogImg = document.querySelector('meta[property="og:image"]');
          if (ogImg) ogImg.setAttribute('content', location.origin + '/' + assetUrl(String(a.image).replace(/^\/+/, '')));
        }

        $('#articleCat').textContent = categoryLabel(a);
        $('#articleTitle').textContent = af(a, 'title');
        $('#articleSub').textContent = af(a, 'subtitle') || '';
        $('#articleMeta').innerHTML =
          '<span>' + escapeHtml(authorName()) + '</span><span class="sep">|</span>' +
          '<span>' + formatDate(a.date) + '</span><span class="sep">|</span>' +
          '<span>' + readingLabel(a.readingTime || 5) + '</span><span class="sep">|</span>' +
          '<span>' + escapeHtml(af(a, 'country') || '') + '</span>';

        var tagsHtml = (a.tags || []).map(function (t) {
          return '<a class="tag" href="tags.html?tag=' + encodeURIComponent(t) + '">' + escapeHtml(tagI18n(t)) + '</a>';
        }).join('');
        $('#articleTags').innerHTML = tagsHtml;

        initArticleShare(a);

        return loadMarkdown(a).then(function (md) {
          var body = $('#articleBody');
          body.innerHTML = renderMarkdown(splitMd(md));
          if (a.image) insertArticleFigure(body, a);
          $$('h2, h3', body).forEach(function (h, i) { h.id = 'sec-' + i; });
          buildToc(body);
          buildPostNav(list, idx);
          renderReferences(a);
          initComments(slug);
        });
      })
      .catch(function (err) {
        console.error('article load failed:', err);
        $('#articleTitle').textContent = LANG === 'en' ? 'Load failed' : '加载失败';
        $('#articleBody').innerHTML = '<div class="empty"><div class="empty__emoji">⚠️</div>' +
          (LANG === 'en' ? 'Failed: ' : '文章加载失败：') + escapeHtml(err.message) + '</div>';
      })
      .finally(function () {
        hidePageLoader();
        hideInlineLoader('#articleBody');
      });
  }

  function buildToc(body) {
    var tocList = $('#tocList'), tocBox = $('#toc');
    if (!tocList) return;
    var heads = $$('h2, h3', body);
    if (!heads.length) { if (tocBox) tocBox.style.display = 'none'; return; }
    tocList.innerHTML = heads.map(function (h) {
      var level = h.tagName === 'H2' ? '' : ' style="padding-left:24px;font-size:.82rem;"';
      return '<li' + level + '><a href="#' + h.id + '">' + escapeHtml(h.textContent) + '</a></li>';
    }).join('');
  }

  function buildPostNav(list, idx) {
    var box = $('#postNav'); if (!box) return;
    var prev = list[idx + 1], next = list[idx - 1];
    var html = '';
    if (prev) html += '<a class="post-nav--prev" href="article.html?slug=' + encodeURIComponent(prev.slug) + '"><div class="post-nav__dir">' + (LANG === 'en' ? '← Previous' : '← 上一篇') + '</div><div class="post-nav__title">' + escapeHtml(af(prev, 'title')) + '</div></a>';
    else html += '<span></span>';
    if (next) html += '<a class="post-nav--next" href="article.html?slug=' + encodeURIComponent(next.slug) + '"><div class="post-nav__dir">' + (LANG === 'en' ? 'Next →' : '下一篇 →') + '</div><div class="post-nav__title">' + escapeHtml(af(next, 'title')) + '</div></a>';
    else html += '<span></span>';
    box.innerHTML = html;
  }

  function renderReferences(a) {
    var box = $('#articleRefs');
    if (!box) return;
    var refs = a.references;
    if (!refs || !refs.length) { box.style.display = 'none'; return; }
    var heading = LANG === 'en' ? 'References' : '参考来源';
    var note = LANG === 'en'
      ? 'Authoritative media reports consulted (within the past week where available).'
      : '本文参考的权威媒体报道（尽可能采用近一周来源）。';
    var items = refs.map(function (r) {
      return '<li class="article-refs__item">' +
        '<a href="' + escapeHtml(r.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(r.title) + '</a>' +
        '<span class="article-refs__meta">' + escapeHtml(r.source || '') + (r.date ? ' · ' + escapeHtml(r.date) : '') + '</span>' +
        '</li>';
    }).join('');
    box.innerHTML =
      '<h2 class="article-refs__title">' + heading + '</h2>' +
      '<p class="article-refs__note">' + note + '</p>' +
      '<ul class="article-refs__list">' + items + '</ul>';
  }

  function shareLinks(a) {
    var url = location.origin + location.pathname.replace(/[^/]*$/, '') + 'article.html?slug=' + encodeURIComponent(a.slug);
    var text = encodeURIComponent(af(a, 'title') + ' · Southeast Asia Watch');
    var u = encodeURIComponent(url);
    return {
      url: url,
      x: 'https://twitter.com/intent/tweet?text=' + text + '&url=' + u,
      fb: 'https://www.facebook.com/sharer/sharer.php?u=' + u,
      weibo: 'https://service.weibo.com/share/share.php?url=' + u + '&title=' + text,
      mail: 'mailto:?subject=' + text + '&body=' + encodeURIComponent('Recommended: ') + u
    };
  }

  // 微信分享：弹出二维码，用户用微信扫码分享（桌面 Web 无直接分享接口）
  function openWechatModal(shareUrl) {
    var modal = $('#wechatModal');
    if (!modal) return;
    var abs = shareUrl;
    try { abs = new URL(shareUrl, location.href).href; } catch (e) {}
    var urlEl = $('#wechatModalUrl'); if (urlEl) urlEl.textContent = abs;
    var box = $('#wechatQr');
    if (box) {
      box.innerHTML = '';
      if (typeof QRCode !== 'undefined') {
        try {
          new QRCode(box, {
            text: abs, width: 200, height: 200,
            colorDark: '#1f1b16', colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.M
          });
        } catch (err) {
          box.innerHTML = '<p style="color:#c0392b">' + (LANG === 'en' ? 'QR generation failed' : '二维码生成失败') + '</p>';
        }
      } else {
        box.innerHTML = '<p style="color:#c0392b">' + (LANG === 'en' ? 'QR library not loaded' : '二维码组件未加载') + '</p>';
      }
    }
    modal.removeAttribute('hidden');
    modal.classList.add('is-open');
  }
  function closeWechatModal() {
    var modal = $('#wechatModal');
    if (modal) { modal.setAttribute('hidden', ''); modal.classList.remove('is-open'); }
  }

  // 为带 data-wechat / data-weibo 属性的分享按钮绑定交互（数据专题卡片等静态区块使用）
  function initShareWidgets() {
    // 静态 data-wechat 按钮（兼容旧版数据专题卡片）
    $$('[data-wechat]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        var url = btn.getAttribute('data-wechat');
        try { url = new URL(url, location.href).href; } catch (e) {}
        openWechatModal(url);
      });
    });
    $$('[data-weibo]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        var abs = btn.getAttribute('data-weibo');
        try { abs = new URL(abs, location.href).href; } catch (e) {}
        var u = encodeURIComponent(abs);
        var t = encodeURIComponent(btn.getAttribute('data-weibo-title') || '');
        window.open('https://service.weibo.com/share/share.php?url=' + u + '&title=' + t, '_blank', 'noopener');
      });
    });
    bindModalClose();
    bindShareDelegation();
  }

  // 全局事件委托：统一处理动态生成的文章卡片与数据专题卡片上的微信弹窗按钮
  function bindShareDelegation() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('.share-wechat');
      if (!btn) return;
      e.preventDefault();
      var url = btn.getAttribute('data-share-url');
      try { url = new URL(url, location.href).href; } catch (e) {}
      openWechatModal(url);
    });
  }

  // 绑定微信分享弹窗的关闭按钮、背景点击、ESC 关闭
  function bindModalClose() {
    var modal = $('#wechatModal');
    if (!modal) return;
    if (modal.dataset.closeBound) return;
    modal.dataset.closeBound = 'true';
    $$('#wechatModal [data-close]').forEach(function (el) {
      el.addEventListener('click', closeWechatModal);
    });
    modal.addEventListener('click', function (e) {
      if (e.target === modal || e.target.classList.contains('modal__backdrop')) closeWechatModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) closeWechatModal();
    });
  }

  function initArticleShare(a) {
    var s = shareLinks(a);
    bindModalClose();
    $('#shareX').href = s.x; $('#shareFb').href = s.fb; $('#shareMail').href = s.mail;
    if ($('#shareWeibo')) $('#shareWeibo').href = s.weibo;
    if ($('#shareWechat')) {
      $('#shareWechat').addEventListener('click', function (e) {
        e.preventDefault(); openWechatModal(s.url);
      });
    }
    var copy = $('#copyLink');
    copy.addEventListener('click', function (e) {
      e.preventDefault();
      var raw = location.href;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(raw).then(function () {
          copy.textContent = LANG === 'en' ? 'Copied ✓' : '已复制 ✓';
          setTimeout(function () { copy.textContent = LANG === 'en' ? 'Copy link' : '复制链接'; }, 1800);
        });
      }
    });
  }

  /* ---------- 文章评论（基于 localStorage 的纯前端留言板） ---------- */
  function commentStorageKey(slug) { return 'sea-comments-' + slug; }
  function commentAuthorKey() { return 'sea-comment-author'; }
  function loadSavedAuthor() {
    try { return JSON.parse(localStorage.getItem(commentAuthorKey()) || '{}'); } catch (e) { return {}; }
  }
  function saveAuthorProfile(profile) {
    try { localStorage.setItem(commentAuthorKey(), JSON.stringify(profile)); } catch (e) {}
  }
  function getComments(slug) {
    try { return JSON.parse(localStorage.getItem(commentStorageKey(slug)) || '[]'); } catch (e) { return []; }
  }
  function pushComment(slug, comment) {
    var list = getComments(slug);
    list.unshift(comment);
    try { localStorage.setItem(commentStorageKey(slug), JSON.stringify(list)); } catch (e) {}
  }
  function renderCommentsList(slug) {
    var box = $('#commentsList'); if (!box) return;
    var list = getComments(slug);
    if (!list.length) {
      var emptyText = LANG === 'en' ? 'No comments yet. Be the first to leave a reply.' : '暂无评论，欢迎发表第一条评论。';
      box.innerHTML = '<p class="comments__empty" data-zh="暂无评论，欢迎发表第一条评论。" data-en="No comments yet. Be the first to leave a reply.">' + escapeHtml(emptyText) + '</p>';
      return;
    }
    box.innerHTML = '<h3 class="comments__count">' + list.length + (LANG === 'en' ? ' comment' + (list.length > 1 ? 's' : '') : ' 条评论') + '</h3>' +
      list.map(function (c, i) {
        return '<article class="comment" id="comment-' + i + '">' +
          '<div class="comment__header">' +
            '<span class="comment__author">' + escapeHtml(c.name) + '</span>' +
            (c.website ? '<a class="comment__site" href="' + escapeHtml(c.website) + '" target="_blank" rel="noopener">' + (LANG === 'en' ? 'Website' : '网站') + '</a>' : '') +
            '<span class="comment__date">' + formatDate(c.date) + '</span>' +
          '</div>' +
          '<div class="comment__body">' + escapeHtml(c.comment).replace(/\n/g, '<br>') + '</div>' +
        '</article>';
      }).join('');
  }
  function initComments(slug) {
    var section = $('#comments'); if (!section) return;
    var form = $('#commentsForm'); if (!form) return;
    renderCommentsList(slug);
    var saved = loadSavedAuthor();
    if (saved.name && $('#commentName')) $('#commentName').value = saved.name;
    if (saved.email && $('#commentEmail')) $('#commentEmail').value = saved.email;
    if (saved.website && $('#commentWebsite')) $('#commentWebsite').value = saved.website;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bodyEl = $('#commentBody'), nameEl = $('#commentName'), emailEl = $('#commentEmail'), websiteEl = $('#commentWebsite'), saveEl = $('#commentSave'), statusEl = $('#commentStatus');
      var comment = { comment: (bodyEl ? bodyEl.value : '').trim(), name: (nameEl ? nameEl.value : '').trim(), email: (emailEl ? emailEl.value : '').trim(), website: (websiteEl ? websiteEl.value : '').trim(), date: new Date().toISOString().slice(0, 10) };
      if (!comment.comment || !comment.name || !comment.email) {
        if (statusEl) { statusEl.textContent = LANG === 'en' ? 'Please fill in the required fields.' : '请填写必填项。'; statusEl.className = 'comments__status comments__status--error'; }
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(comment.email)) {
        if (statusEl) { statusEl.textContent = LANG === 'en' ? 'Please enter a valid email address.' : '请输入有效的邮箱地址。'; statusEl.className = 'comments__status comments__status--error'; }
        return;
      }
      pushComment(slug, comment);
      if (saveEl && saveEl.checked) saveAuthorProfile({ name: comment.name, email: comment.email, website: comment.website });
      form.reset();
      if (saved.name && $('#commentName')) $('#commentName').value = saved.name;
      if (saved.email && $('#commentEmail')) $('#commentEmail').value = saved.email;
      if (saved.website && $('#commentWebsite')) $('#commentWebsite').value = saved.website;
      renderCommentsList(slug);
      if (statusEl) { statusEl.textContent = LANG === 'en' ? 'Your comment has been posted. Thank you!' : '评论已发表，谢谢！'; statusEl.className = 'comments__status comments__status--success'; }
      setTimeout(function () { if (statusEl) { statusEl.textContent = ''; statusEl.className = 'comments__status'; } }, 4000);
    });
  }

  function insertArticleFigure(body, a) {
    var firstP = body.querySelector('p');
    if (!firstP) return;
    var fig = document.createElement('figure');
    fig.className = 'article-figure';
    var credit = escapeHtml(a.imageCredit || 'Pexels');
    var accessed = formatDate(a.imageAccessed || a.date);
    var cap = LANG === 'en'
      ? ('Image source: ' + credit + '. Accessed ' + accessed + '.')
      : ('图片来源：' + credit + '，访问时间：' + accessed + '。');
    fig.innerHTML =
      '<img src="' + escapeHtml(assetUrl(a.image)) + '" alt="' + escapeHtml(af(a, 'imageAlt') || '') + '">' +
      '<figcaption>' + cap + '</figcaption>';
    firstP.parentNode.insertBefore(fig, firstP.nextSibling);
  }

  /* ============================================================
   * 标签页
   * ============================================================ */
  function initTags() {
    if (!$('#gridList')) return;
    var currentTag = getQuery('tag');
    showPageLoader();
    showInlineLoader('#gridList');
    loadArticles()
      .then(function (list) {
        applyFilter(currentTag, list);
        updateTagsHero(currentTag);
      })
      .catch(function (err) {
        console.error('tags load failed:', err);
        $('#gridList').innerHTML = '<div class="empty">' + (LANG === 'en' ? 'Load failed' : '加载失败') + '</div>';
      })
      .finally(function () {
        hidePageLoader();
        hideInlineLoader('#gridList');
      });
  }

  function updateTagsHero(tag) {
    var title = $('#tagsHeroTitle');
    var subtitle = $('#tagsHeroSubtitle');
    if (!title || !tag) return;
    var label = tagI18n(tag);
    title.textContent = label;
    if (subtitle) {
      subtitle.textContent = LANG === 'en'
        ? 'Articles tagged with "' + escapeHtml(label) + '"'
        : '「' + escapeHtml(label) + '」相关文章';
    }
  }

  function applyFilter(tag, list) {
    var box = $('#gridList');
    // tag 是中文键；筛选时按原始中文 tag 匹配
    // tag 是中文键；按原始中文 tag 匹配（tags 中含该标签，或文章分类即该标签），保证分类导航页完整
    var filtered = tag ? list.filter(function (a) { return (a.tags || []).indexOf(tag) !== -1 || a.category === tag; }) : list;
    if (!filtered.length) {
      box.innerHTML = '<div class="empty" style="grid-column:1/-1;"><div class="empty__emoji">🗂️</div>' +
        (LANG === 'en' ? 'No articles for "' + escapeHtml(tag ? tagI18n(tag) : '') + '".' : '暂无「' + escapeHtml(tag || '') + '」相关文章。') + '</div>';
      return;
    }
    box.innerHTML = filtered.map(function (a) {
      return '<article class="grid-card">' +
        '<div class="grid-card__cat">' + escapeHtml(categoryLabel(a)) + ' · ' + escapeHtml(af(a, 'country') || '') + '</div>' +
        '<h3 class="grid-card__title"><a href="article.html?slug=' + encodeURIComponent(a.slug) + '">' + escapeHtml(af(a, 'title')) + '</a></h3>' +
        '<p class="grid-card__excerpt">' + escapeHtml(af(a, 'summary') || af(a, 'subtitle') || '') + '</p>' +
        '<div class="grid-card__meta"><span>' + formatDateShort(a.date) + '</span><span>' + readingLabel(a.readingTime || 5) + '</span></div>' +
      '</article>';
    }).join('');
  }

  /* ============================================================
   * 启动
   * ============================================================ */
  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  /* ---------- 跨页 hash 锚点修正 ----------
   * 首页三大区块（轮播/最新/排行/分类）由 initHome() 异步 fetch 注入，
   * 浏览器原生 hash 滚动在 DOMContentLoaded 时目标上方还是空占位、高度很小，
   * 内容注入后目标被推下数百 px，造成「首次点击不跳、二次才跳」。
   * 内容/图片/字体就绪后主动按 80px 顶导偏移重新定位一次即可修正。 */
  function scrollToHash() {
    var hash = window.location.hash || '';
    if (hash.length < 2 || hash.charAt(0) !== '#') return;
    var id = decodeURIComponent(hash.slice(1));
    if (!id) return;
    var target = document.getElementById(id);
    if (!target) return;
    var headerH = 80; // 与 CSS scroll-padding-top 一致（64px 顶导 + 16px 缓冲）
    var top = target.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0) - headerH;
    if (top < 0) top = 0;
    window.scrollTo({ top: top, behavior: 'auto' });
  }

  /* ---------- "Why Southeast Asia?" 数字滚动 + 渐入动画 ---------- */
  function initWhySEA() {
    var section = $('#whySEA');
    if (!section) return;
    // 每个 stat 卡片包含中英两个数字版本（.why-sea__num-locale--en / --zh），
    // 只对当前语言可见的那一个启动动画，避免冗余 DOM 写入。
    var localeClass = LANG === 'en' ? '.why-sea__num-locale--en' : '.why-sea__num-locale--zh';
    var values = $$(localeClass + ' .why-sea__value', section);
    if (!values.length) return;
    if (typeof window.IntersectionObserver === 'undefined') {
      values.forEach(function (el) { el.textContent = formatStat(el.dataset.target, parseInt(el.dataset.decimals || '0', 10), el.dataset.suffix || ''); });
      $$('.why-sea__stat', section).forEach(function (s) { s.classList.add('is-in'); });
      return;
    }

    function formatStat(target, decimals, suffix) {
      var n = Number(target);
      if (decimals > 0) return n.toFixed(decimals) + suffix;
      return Math.round(n) + suffix;
    }

    function animateCount(el) {
      var target = parseFloat(el.dataset.target);
      var decimals = parseInt(el.dataset.decimals || '0', 10);
      var suffix = el.dataset.suffix || '';
      var duration = 1600;
      var startTs = null;
      function step(ts) {
        if (!startTs) startTs = ts;
        var p = Math.min(1, (ts - startTs) / duration);
        // ease-out cubic
        var eased = 1 - Math.pow(1 - p, 3);
        var cur = target * eased;
        el.textContent = formatStat(cur, decimals, suffix);
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = formatStat(target, decimals, suffix);
      }
      requestAnimationFrame(step);
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var card = entry.target;
        card.classList.add('is-in');
        var locale = card.querySelector(localeClass);
        if (!locale) return;
        var stat = locale.querySelector('.why-sea__value');
        if (stat) animateCount(stat);
        io.unobserve(card);
      });
    }, { threshold: 0.35 });

    $$('.why-sea__stat', section).forEach(function (s) { io.observe(s); });
  }

  /* ---------- 首页照片轮播（全宽，参考深职大布局） ---------- */
  function initHeroBanner() {
    var slides = $$('.hero-banner__slide');
    var dots = $$('.hero-banner__dot');
    var prevBtn = $('#bannerPrev');
    var nextBtn = $('#bannerNext');
    if (!slides.length) return;

    var current = 0;
    var timer = null;
    var INTERVAL = 5000; // 5 秒自动切换

    function goTo(index) {
      slides[current].classList.remove('is-active');
      dots[current].classList.remove('is-active');
      current = (index + slides.length) % slides.length;
      slides[current].classList.add('is-active');
      dots[current].classList.add('is-active');
    }

    function next() { goTo(current + 1); }
    function prev() { goTo(current - 1); }

    function startAuto() {
      stopAuto();
      timer = setInterval(next, INTERVAL);
    }
    function stopAuto() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    // 箭头按钮
    if (nextBtn) nextBtn.addEventListener('click', function () { next(); startAuto(); });
    if (prevBtn) prevBtn.addEventListener('click', function () { prev(); startAuto(); });

    // 指示点
    dots.forEach(function (dot, i) {
      dot.addEventListener('click', function () { goTo(i); startAuto(); });
    });

    // 触摸滑动支持（移动端）
    var startX = 0;
    var bannerEl = $('#heroBannerSlides');
    if (bannerEl) {
      bannerEl.addEventListener('touchstart', function (e) {
        startX = e.touches[0].clientX; stopAuto();
      }, { passive: true });
      bannerEl.addEventListener('touchend', function (e) {
        var diff = e.changedTouches[0].clientX - startX;
        if (Math.abs(diff) > 50) { diff > 0 ? prev() : next(); }
        startAuto();
      }, { passive: true });
    }

    // 鼠标悬停暂停
    var bannerSection = $('.hero-banner');
    if (bannerSection) {
      bannerSection.addEventListener('mouseenter', stopAuto);
      bannerSection.addEventListener('mouseleave', startAuto);
    }

    // 启动自动播放
    startAuto();
  }

  function initSearch() {
    var btn = $('#searchToggle');
    if (!btn) return;

    var modal = document.createElement('div');
    modal.className = 'search-modal';
    modal.id = 'searchModal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', LANG === 'en' ? 'Search' : '搜索');
    modal.setAttribute('hidden', 'true');
    modal.innerHTML =
      '<div class="search-panel">' +
        '<div class="search-head">' +
          '<input type="search" class="search-input" id="searchInput" placeholder="' + (LANG === 'en' ? 'Search articles...' : '搜索文章…') + '" autocomplete="off">' +
          '<button type="button" class="search-close" id="searchClose" aria-label="' + (LANG === 'en' ? 'Close' : '关闭') + '">✕</button>' +
        '</div>' +
        '<div class="search-results" id="searchResults"></div>' +
      '</div>';
    document.body.appendChild(modal);

    function open() {
      modal.hidden = false;
      document.body.classList.add('search-open');
      setTimeout(function () { var input = $('#searchInput'); if (input) input.focus(); }, 10);
      renderResults('');
    }
    function close() {
      modal.hidden = true;
      document.body.classList.remove('search-open');
      btn.focus();
    }
    btn.addEventListener('click', open);
    $('#searchClose').addEventListener('click', close);
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) { e.preventDefault(); close(); }
      if (e.key === '/' && modal.hidden && document.activeElement && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); open(); }
    });

    var input = $('#searchInput'), debounce;
    input.addEventListener('input', function () {
      clearTimeout(debounce);
      var q = input.value.trim();
      debounce = setTimeout(function () { renderResults(q); }, 150);
    });

    function renderResults(q) {
      var box = $('#searchResults');
      if (!q) {
        box.innerHTML = '<p class="search-hint">' + (LANG === 'en' ? 'Type to search titles, summaries, tags, and categories.' : '输入关键词搜索标题、摘要、标签与分类。') + '</p>';
        return;
      }
      box.innerHTML = '';
      showInlineLoader(box);
      loadArticles().then(function (list) {
        hideInlineLoader(box);
        var ql = q.toLowerCase();
        var filtered = list.filter(function (a) {
          var en = a.en || {};
          var hay = [
            a.title, a.subtitle, a.summary, a.category, a.country, (a.tags || []).join(' '),
            en.title, en.subtitle, en.summary, en.category, en.country
          ].join(' ').toLowerCase();
          return hay.indexOf(ql) !== -1;
        });
        if (!filtered.length) {
          box.innerHTML = '<p class="search-empty">' + (LANG === 'en' ? 'No articles found.' : '未找到相关文章。') + '</p>';
          return;
        }
        box.innerHTML = filtered.map(function (a) {
          return '<a class="search-result" href="article.html?slug=' + encodeURIComponent(a.slug) + '">' +
            '<div class="search-result__cat">' + escapeHtml(categoryLabel(a)) + ' · ' + escapeHtml(af(a, 'country') || '') + '</div>' +
            '<div class="search-result__title">' + escapeHtml(af(a, 'title')) + '</div>' +
            '<div class="search-result__excerpt">' + escapeHtml(af(a, 'summary') || af(a, 'subtitle') || '') + '</div>' +
          '</a>';
        }).join('');
      });
    }
  }

  function initPWA() {
    if (!('serviceWorker' in navigator)) return;
    // 仅在安全上下文（https 或 localhost）注销，避免 file:// 直接打开时报错
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
    // 清理旧 Service Worker 与全部缓存：Vercel 在大陆不稳定，旧 SW 的缓存策略
    // 导致部分用户长期滞留旧页面。新策略是放弃 SW 缓存，所有请求直接走网络。
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      regs.forEach(function (r) { r.unregister(); });
    });
    if (window.caches) {
      caches.keys().then(function (keys) {
        keys.forEach(function (k) { caches.delete(k); });
      });
    }
  }

  function initLightbox() {
    // 避免重复创建
    if (document.querySelector('.lightbox')) return;
    var overlay = document.createElement('div');
    overlay.className = 'lightbox';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML =
      '<button class="lightbox__close" aria-label="关闭">&times;</button>' +
      '<div class="lightbox__content"></div>' +
      '<div class="lightbox__caption"></div>';
    document.body.appendChild(overlay);
    var lbContent = overlay.querySelector('.lightbox__content');
    var lbCap = overlay.querySelector('.lightbox__caption');

    function open() {
      overlay.classList.add('is-open');
      document.body.style.overflow = 'hidden';
    }
    function close() {
      overlay.classList.remove('is-open');
      document.body.style.overflow = '';
      // 关闭后清空内容，避免下次打开闪现旧图/旧表
      setTimeout(function () {
        lbContent.innerHTML = '';
        lbCap.textContent = '';
        lbContent.removeAttribute('data-kind');
      }, 240);
    }

    // 放大图片：题图(.article-figure) / 正文图(.markdown)（文章头图已移除，正文仅保留题图一张）
    function openImage(src, alt) {
      lbContent.setAttribute('data-kind', 'img');
      lbContent.innerHTML = '<img class="lightbox__img" alt="">';
      var im = lbContent.querySelector('img');
      im.src = src;
      im.alt = alt || '';
      lbCap.textContent = alt || '';
      lbCap.style.display = alt ? '' : 'none';
      open();
    }

    // 放大表格：正文中的表点开即全屏查看（可滚动、双指缩放）
    function openTable(tableEl) {
      var clone = tableEl.cloneNode(true);
      clone.removeAttribute('id');
      lbContent.setAttribute('data-kind', 'table');
      lbContent.innerHTML = '';
      lbContent.appendChild(clone);
      lbCap.style.display = 'none';
      open();
    }

    // 事件委托：图片或表格都可点击放大
    document.addEventListener('click', function (e) {
      // 表格（含表内单元格点击）
      var tbl = e.target.closest && e.target.closest('.markdown table');
      if (tbl) {
        e.preventDefault();
        openTable(tbl);
        return;
      }
      // 图片
      var img = e.target.closest && e.target.closest('img');
      if (!img) return;
      var allowed = img.closest('.markdown, .article-figure');
      if (!allowed) return;
      e.preventDefault();
      var full = img.getAttribute('data-full') || img.currentSrc || img.src;
      openImage(full, img.alt);
    });
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay || e.target.classList.contains('lightbox__close')) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('is-open')) close();
    });
  }

  ready(function () {
    applyLang();
    initSeoMeta();
    initLangSwitch();
    initNavToggle();
    initSubscribe();
    initHome();
    initHeroBanner();
    initArticle();
    initLightbox();
    initTags();
    initSearch();
    initPWA();
    initWhySEA();
    // 图片/字体加载完成后页面高度可能再变化，兜底重新定位 hash 锚点
    window.addEventListener('load', scrollToHash);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(scrollToHash);
  });
})();
