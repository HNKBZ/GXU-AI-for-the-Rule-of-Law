from __future__ import annotations

import io
from datetime import datetime, timedelta, timezone
from typing import Literal
from urllib.parse import quote

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from fastapi import APIRouter
from fastapi.responses import Response
from pydantic import BaseModel, Field

router = APIRouter()
BEIJING_TZ = timezone(timedelta(hours=8))

ViolationType = Literal[
    "ai_voice",
    "ai_face",
    "price_discrimination",
    "privacy_overreach",
    "unmarked_aigc",
]

VIOLATION_PROFILES: dict[str, dict] = {
    "ai_voice": {
        "label": "AI 声音克隆侵权（声音权 / 深度合成违规）",
        "doc_title": "关于未经授权使用 AI 克隆自然人声音侵权的投诉举报书",
        "authorities": "中央网信办违法和不良信息举报中心（12377） / 广西壮族自治区网信办 / 涉事短视频平台侵权投诉通道",
        "laws": [
            "《中华人民共和国民法典》第 1023 条：对自然人声音的保护，参照适用肖像权保护的有关规定。",
            "《互联网信息服务深度合成管理规定》第 14 条：提供人脸、人声等生物识别信息编辑功能的，应当提示使用者依法告知被编辑个人并取得其单独同意。",
            "《人工智能生成合成内容标识办法》（2025）第 4 条、第 10 条：须履行显式与隐式标识义务，严禁恶意删除或隐匿标识。",
        ],
        "evidence": [
            "完整录屏涉事账号主页信息、实名认证主体及涉案带货/配音视频播放全过程（保留系统时间与网址链接）。",
            "下载或缓存涉案视频原文件，留存发布时间、点赞评论及带货商品橱窗截图以证明商业获利事实。",
            "准备本人原始公开声音素材（如原视频、播音稿件或身份证明），用于声纹可识别性比对。",
            "如涉及较大经济损失，建议通过公证处或可信时间戳对网页及视频完成电子数据固证。",
        ],
        "default_demands": [
            "立即下架全部涉嫌未经授权克隆本人声音的违规视频与音频内容",
            "依法核查并处置涉事违规账号，披露侵权主体必要实名信息以便民事追责",
            "责令侵权方赔礼道歉、消除影响并依法承担相应赔偿责任",
        ],
    },
    "ai_face": {
        "label": "AI 换脸 / 深度伪造肖像侵权",
        "doc_title": "关于利用 AI 换脸技术侵害自然人肖像权与名誉权的投诉举报书",
        "authorities": "中央网信办举报中心（12377） / 公安机关网安部门 / 涉事网络内容服务平台",
        "laws": [
            "《中华人民共和国民法典》第 1019 条：任何组织或者个人不得以丑化、污损，或者利用信息技术手段伪造等方式侵害他人的肖像权。",
            "《互联网信息服务深度合成管理规定》第 14 条、第 17 条：深度合成人脸信息须取得个人单独同意，并按规定显著标识。",
            "《治安管理处罚法》及《反电信网络诈骗法》相关规定（若涉及诽谤或仿冒诈骗）。",
        ],
        "evidence": [
            "第一时间录屏保存换脸视频链接、发布账号 UID、传播数据及评论区内容。",
            "留存原始真人照片或原视频文件作为权属比对依据，证明涉案画面系伪造合成。",
            "若发现涉案账号利用换脸冒充本人实施诈骗，立即保存聊天记录与收款账户信息并拨打 110 或 96110 报警。",
            "通过平台官方举报通道提交通知—删除函，并留存举报回执编号。",
        ],
        "default_demands": [
            "立即断开链接并永久删除全部 AI 换脸侵权视频及图文",
            "依法封禁违法账号，阻断虚假伪造内容进一步扩散",
            "依法追究制作与传播主体民事侵权及行政/刑事法律责任",
        ],
    },
    "price_discrimination": {
        "label": "算法大数据杀熟（自动化价格歧视）",
        "doc_title": "关于网络平台涉嫌利用算法实施“大数据杀熟”价格歧视的投诉举报书",
        "authorities": "全国 12315 市场监督管理投诉举报平台 / 广西壮族自治区市场监管局 / 网信部门",
        "laws": [
            "《中华人民共和国个人信息保护法》第 24 条：个人信息处理者利用个人信息进行自动化决策，不得对个人在交易价格等交易条件上实行不合理的差别待遇。",
            "《互联网信息服务算法推荐管理规定》第 21 条：算法推荐服务提供者向消费者销售商品或者提供服务的，不得根据消费者的偏好、交易习惯等特征，利用算法在交易价格等交易条件上实施不合理的差别待遇等违法行为。",
            "《中华人民共和国消费者权益保护法》第 55 条：经营者提供商品或者服务有欺诈行为的，应当按照消费者的要求增加赔偿其受到的损失（退一赔三）。",
        ],
        "evidence": [
            "使用两台不同机型或新老用户账号，在同一时刻、同一入住/消费条件下对同一商品页面完整录屏对比价格与优惠券差异。",
            "保存实际订单支付凭证、电子发票、商品详情页截图及平台客服沟通记录。",
            "在平台隐私设置中截图留存是否提供便捷的“关闭个性化推荐”入口。",
            "记录平台官方挂牌价与实付价差额，便于主张退还差价或惩罚性赔偿。",
        ],
        "default_demands": [
            "依法核查涉事平台动态定价算法规则，查处自动化价格歧视行为",
            "责令平台退还不合理溢价差额并依法承担消费欺诈赔偿责任",
            "督促平台公开透明定价规则并保障用户一键关闭个性化推荐权",
        ],
    },
    "privacy_overreach": {
        "label": "App 强制刷脸 / 过度采集个人敏感信息",
        "doc_title": "关于移动应用涉嫌违规强制采集生物特征与过度索权的投诉举报书",
        "authorities": "中央网信办 App 违法违规收集使用个人信息举报渠道 / 工信部 12300 / 广西壮族自治区网信办",
        "laws": [
            "《中华人民共和国个人信息保护法》第 6 条：收集个人信息应当限于实现处理目的的最小范围，不得过度收集个人信息。",
            "《中华人民共和国个人信息保护法》第 28 条、第 29 条：人脸等生物识别信息属于敏感个人信息，处理须具有特定目的和充分必要性，并取得个人单独同意。",
            "《中华人民共和国民法典》第 1035 条：处理自然人个人信息应当遵循合法、正当、必要原则，不得过度处理。",
        ],
        "evidence": [
            "截屏留存涉事 App 隐私政策中“一揽子捆绑授权”或拒绝授权即退出无法使用的页面提示。",
            "记录系统权限管理中该 App 频繁后台调用摄像头、相册、通讯录或位置权限的日志截图。",
            "留存 App 版本号、应用商店下载来源及运营公司名称（ICP 备案信息）。",
            "截图证明曾通过客服或设置页申请删除生物特征/注销账号但遭推诿或设障。",
        ],
        "default_demands": [
            "责令运营主体立即停止超范围采集人脸、相册等敏感个人信息行为",
            "提供非刷脸等可替代验证方式，并彻底删除已违规采集的个人敏感数据",
            "依法对违规 App 予以通报整改或下架处理",
        ],
    },
    "unmarked_aigc": {
        "label": "恶意抹除 AI 标识 / 传播未标注虚假合成内容",
        "doc_title": "关于恶意抹除 AI 生成标识并传播未标注深度合成内容的举报书",
        "authorities": "中央网信办违法和不良信息举报中心（12377） / 广西壮族自治区网信办",
        "laws": [
            "《人工智能生成合成内容标识办法》（2025）第 4 条、第 5 条：人工智能生成合成内容应当依法添加显著提示标识并在文件元数据中添加隐式标识。",
            "《人工智能生成合成内容标识办法》（2025）第 10 条：任何组织和个人不得恶意删除、篡改、伪造、隐匿本办法规定的生成合成内容标识。",
            "《生成式人工智能服务管理暂行办法》第 4 条、第 12 条：提供和使用生成式 AI 服务不得生成虚假有害信息，须依法履行内容标识义务。",
        ],
        "evidence": [
            "保存原始发布页面链接、账号主页截图以及该内容造成公众误解或不良影响的评论转发截图。",
            "下载涉案图片/视频原文件，并通过本平台水印核验模块留存无隐式元数据或疑似篡改的核验报告截图。",
            "如存在官方辟谣通报或权威出处，一并作为对照证据提交。",
        ],
        "default_demands": [
            "立即对未标注 AI 合成的误导性内容采取下架、限流或强制补加显著提示标识措施",
            "依法核查并处罚恶意抹除国标显/隐式标识的责任主体",
            "督促内容传播平台严格落实发布前元数据核验与显著提示责任",
        ],
    },
}


class ComplaintDocRequest(BaseModel):
    violation_type: ViolationType = "ai_voice"
    complainant_name: str = Field(default="广西大学学生/市民（提交时补填实名）", max_length=60)
    contact_info: str = Field(default="138-XXXX-XXXX（提交时补填）", max_length=80)
    target_platform: str = Field(default="某短视频平台涉事账号（账号 ID：待核查）", max_length=120)
    incident_date: str = Field(default="", max_length=40)
    facts: str = Field(
        default="近日发现涉事账号未经本人授权，利用本人公开录音通过 AI 语音合成技术制作商业带货视频并公开发布，且未标注任何人工智能生成合成标识，已对本人声誉与合法权益造成不良影响。",
        min_length=5,
        max_length=1500,
    )
    demands: list[str] = Field(default_factory=list)


def _build_complaint_payload(req: ComplaintDocRequest) -> dict:
    profile = VIOLATION_PROFILES[req.violation_type]
    today_str = datetime.now(BEIJING_TZ).strftime("%Y年%m月%d日")
    incident_date = req.incident_date.strip() or today_str
    demands = [d.strip() for d in req.demands if d.strip()] or profile["default_demands"]
    doc_no = f"GF-WQ-{datetime.now(BEIJING_TZ).strftime('%Y%m%d%H%M')}"

    facts_clean = req.facts.strip()
    full_lines = [
        profile["doc_title"],
        f"文书编号：{doc_no}",
        "",
        f"受理单位：{profile['authorities']}",
        f"投诉举报人：{req.complainant_name.strip() or '实名补填'}",
        f"联系方式：{req.contact_info.strip() or '实名补填'}",
        f"被举报主体/平台：{req.target_platform.strip() or '待核查主体'}",
        f"事发时间：{incident_date}",
        "",
        "一、基本事实与侵权经过",
        f"    {facts_clean}",
        "",
        "二、适用法律与规章依据",
        *[f"    {i}. {law}" for i, law in enumerate(profile["laws"], start=1)],
        "",
        "三、投诉举报核心诉求",
        *[f"    {i}. {dm}" for i, dm in enumerate(demands, start=1)],
        "",
        "四、配套电子固证与维权核对清单",
        *[f"    [ ] {i}. {ev}" for i, ev in enumerate(profile["evidence"], start=1)],
        "",
        "    此致",
        f"{profile['authorities'].split(' / ')[0]}",
        "",
        f"投诉举报人（签章）：{req.complainant_name.strip() or '______________'}",
        f"日期：{today_str}",
        "",
        "（本件由《桂法智鉴》智慧普法平台依据现行公开法律法规辅助生成，正式提交前请核对实名信息与原始证据材料。）",
    ]

    return {
        "docNo": doc_no,
        "title": profile["doc_title"],
        "violationLabel": profile["label"],
        "authorities": profile["authorities"],
        "complainantName": req.complainant_name.strip() or "实名补填",
        "contactInfo": req.contact_info.strip() or "实名补填",
        "targetPlatform": req.target_platform.strip() or "待核查主体",
        "incidentDate": incident_date,
        "facts": facts_clean,
        "laws": profile["laws"],
        "demands": demands,
        "evidenceChecklist": profile["evidence"],
        "generatedDate": today_str,
        "fullText": "\n".join(full_lines),
    }


@router.get("/complaint-presets")
def get_complaint_presets():
    return {
        "types": [
            {
                "id": k,
                "label": v["label"],
                "defaultDemands": v["default_demands"],
            }
            for k, v in VIOLATION_PROFILES.items()
        ]
    }


@router.post("/complaint-doc")
def generate_complaint_doc(req: ComplaintDocRequest):
    return _build_complaint_payload(req)


def _set_cn_run(run, font_name: str, size_pt: float, bold: bool = False, color: tuple[int, int, int] | None = None):
    run.font.name = font_name
    run._element.rPr.rFonts.set(qn("w:eastAsia"), font_name)
    run.font.size = Pt(size_pt)
    run.bold = bold
    if color:
        run.font.color.rgb = RGBColor(*color)


@router.post("/complaint-doc/export")
def export_complaint_docx(req: ComplaintDocRequest):
    data = _build_complaint_payload(req)

    doc = Document()
    for section in doc.sections:
        section.top_margin = Cm(2.5)
        section.bottom_margin = Cm(2.5)
        section.left_margin = Cm(2.8)
        section.right_margin = Cm(2.8)

    # 红头主标题
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_after = Pt(6)
    r_title = p_title.add_run(data["title"])
    _set_cn_run(r_title, "方正小标宋简体", 18, bold=True, color=(166, 36, 36))

    p_no = doc.add_paragraph()
    p_no.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_no.paragraph_format.space_after = Pt(12)
    r_no = p_no.add_run(f"文书参考编号：{data['docNo']}  |  生成日期：{data['generatedDate']}")
    _set_cn_run(r_no, "仿宋", 10, color=(110, 95, 85))

    # 基本信息段
    meta_rows = [
        ("受理单位：", data["authorities"]),
        ("投诉举报人：", data["complainantName"]),
        ("联系方式：", data["contactInfo"]),
        ("被举报主体：", data["targetPlatform"]),
        ("事发时间：", data["incidentDate"]),
    ]
    for k, v in meta_rows:
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(3)
        rk = p.add_run(k)
        _set_cn_run(rk, "黑体", 11.5, bold=True, color=(42, 17, 18))
        rv = p.add_run(v)
        _set_cn_run(rv, "仿宋", 11.5, color=(30, 41, 59))

    def _add_section_heading(text: str):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(12)
        p.paragraph_format.space_after = Pt(5)
        r = p.add_run(text)
        _set_cn_run(r, "黑体", 13, bold=True, color=(150, 24, 32))

    _add_section_heading("一、基本事实与侵权经过")
    p_fact = doc.add_paragraph()
    p_fact.paragraph_format.first_line_indent = Cm(0.75)
    p_fact.paragraph_format.line_spacing = 1.45
    r_fact = p_fact.add_run(data["facts"])
    _set_cn_run(r_fact, "仿宋", 12, color=(30, 41, 59))

    _add_section_heading("二、适用法律与规章依据")
    for idx, law in enumerate(data["laws"], start=1):
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Cm(0.5)
        p.paragraph_format.line_spacing = 1.4
        r = p.add_run(f"{idx}. {law}")
        _set_cn_run(r, "仿宋", 11.5, color=(30, 41, 59))

    _add_section_heading("三、投诉举报核心诉求")
    for idx, dm in enumerate(data["demands"], start=1):
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Cm(0.5)
        p.paragraph_format.line_spacing = 1.4
        r = p.add_run(f"{idx}. {dm}")
        _set_cn_run(r, "仿宋", 11.5, bold=True, color=(30, 41, 59))

    _add_section_heading("四、配套电子固证核对清单（提交前自检）")
    for idx, ev in enumerate(data["evidenceChecklist"], start=1):
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Cm(0.5)
        p.paragraph_format.line_spacing = 1.35
        r = p.add_run(f"□ {idx}. {ev}")
        _set_cn_run(r, "仿宋", 11, color=(55, 65, 81))

    # 落款
    p_salute = doc.add_paragraph()
    p_salute.paragraph_format.space_before = Pt(14)
    r_sal = p_salute.add_run("此致\n敬礼！")
    _set_cn_run(r_sal, "仿宋", 12, color=(30, 41, 59))

    p_sign = doc.add_paragraph()
    p_sign.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p_sign.paragraph_format.space_before = Pt(10)
    r_sign = p_sign.add_run(f"投诉举报人（签章）：{data['complainantName']}\n日期：{data['generatedDate']}")
    _set_cn_run(r_sign, "仿宋", 12, color=(30, 41, 59))

    p_note = doc.add_paragraph()
    p_note.paragraph_format.space_before = Pt(14)
    r_note = p_note.add_run("注：本文书由《桂法智鉴》普法平台依据中国现行公开法律法规辅助排版生成，正式递交前请补充实名身份信息并附齐原始电子证据。")
    _set_cn_run(r_note, "仿宋", 9.5, color=(120, 113, 108))

    buf = io.BytesIO()
    doc.save(buf)
    filename = f"投诉举报书_{data['docNo']}.docx"
    return Response(
        content=buf.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename)}",
        },
    )


class AcademicCheckRequest(BaseModel):
    scenario: str = Field(..., min_length=2, max_length=800, description="使用 AI 辅助作业或论文的具体场景描述")
    course_type: str = Field(default="课程论文 / 思政实践", max_length=60)
    tool_name: str = Field(default="DeepSeek / AI 编程助手", max_length=60)


@router.post("/academic-check")
def check_academic_integrity(req: AcademicCheckRequest):
    text = req.scenario.strip()
    lower = text.lower()

    red_keywords = [
        "全文代写", "直接代写", "整篇生成", "直接复制提交", "一字不改", "伪造数据",
        "编造数据", "编造实验", "伪造实验", "编造文献", "伪造文献", "替考", "代考",
        "抹除水印", "去水印", "隐藏ai", "降ai率", "洗稿", "学术不端",
    ]
    yellow_keywords = [
        "初稿", "写一段", "文献综述", "生成法条", "法条引用", "参考文献", "数据分析",
        "实验分析", "翻译", "画图", "图表", "生成代码", "写代码", "总结", "摘要",
    ]
    green_keywords = [
        "润色", "语法", "排错", "debug", "报错", "检索", "线索", "大纲", "思路",
        "启发", "排版", "格式化", "解释概念", "学习", "复习",
    ]

    matched_red = [kw for kw in red_keywords if kw in lower]
    matched_yellow = [kw for kw in yellow_keywords if kw in lower]
    matched_green = [kw for kw in green_keywords if kw in lower]

    today_str = datetime.now(BEIJING_TZ).strftime("%Y年%m月%d日")

    if matched_red:
        return {
            "level": "red",
            "badge": "红灯 · 严禁学术不端",
            "title": "高风险违规使用：触碰学术诚信红线",
            "matchedHints": matched_red,
            "summary": "检测到涉及代写、伪造数据/文献或隐匿 AI 标识的高危行为，违背“人是智力创作主体、AI 是辅助工具”的学术底线。",
            "legalBasis": "《中华人民共和国学位法》第 37 条（学术不端撤销学位规定）；《生成式人工智能服务管理暂行办法》；广西大学学术道德规范。",
            "actions": [
                "立即停止直接提交 AI 生成正文或伪造实验数据的行为，所有核心论点、实验代码与结论必须由本人独立完成与复核。",
                "若已使用 AI 生成参考素材，须彻底重写并保留真实文献出处与原始实验运行日志。",
                "切勿使用所谓“洗稿/去标识”工具试图掩盖 AI 使用痕迹。",
            ],
            "declarationTemplate": (
                f"【警示】当前描述场景（{text[:60]}）属于红灯禁区，不可通过简单声明免责，请先按上述整改意见回到合规使用轨道后再填写声明。"
            ),
        }

    if matched_yellow or not matched_green:
        return {
            "level": "yellow",
            "badge": "黄灯 · 必须人工逐条核验并留痕",
            "title": "审慎辅助场景：谨防大模型“幻觉伪造”",
            "matchedHints": matched_yellow or ["内容辅助生成"],
            "summary": "该场景可用于提高效率，但大模型极易凭空编造法条编号、论文引文或实验分析结论，必须经由人工逐条查证并如实披露。",
            "legalBasis": "《中华人民共和国学位法》及高校生成式 AI 使用指南；《人工智能生成合成内容标识办法》（鼓励透明披露）。",
            "actions": [
                "对 AI 给出的每一条法律条文号、判例案号与参考文献，必须对照官方原文或中国知网/北大法宝逐一核真。",
                "保留关键人机多轮迭代修改记录（Prompt 迭代、人工纠偏过程），作为个人智力主导的过程留痕证据。",
                "在课程论文、实验报告或实践成果附录中粘贴下方《AI 辅助使用规范声明》。",
            ],
            "declarationTemplate": (
                f"【人工智能辅助使用规范声明】\n"
                f"本成果（所属类型：{req.course_type}）在完成过程中，本人使用了 {req.tool_name} 用于“{text[:100]}”等辅助环节。"
                f"本人郑重承诺：所有核心观点、理论框架、法律条文出处及实验验证均由本人独立主导完成并逐条核验原始权威资料，"
                f"不存在全文代写或数据文献伪造行为，相关人机协作过程已完整留痕备查，并由本人对成果真实性与学术规范负全责。\n"
                f"声明人：广西大学学生（签字）  日期：{today_str}"
            ),
        }

    return {
        "level": "green",
        "badge": "绿灯 · 鼓励合规赋能",
        "title": "合规赋能场景：人机协同、价值主导在人",
        "matchedHints": matched_green,
        "summary": "利用 AI 开展语言润色、代码排错、文献线索检索或思路启发，符合新时代人工智能专业“善用技术、严守诚信”的培养导向。",
        "legalBasis": "高校生成式 AI 合理使用规范；《中华人民共和国著作权法》“人类独创性智力投入”原则。",
        "actions": [
            "保持批判性思维，对 AI 给出的代码补丁或润色表达亲自测试验证后再采纳。",
            "在作业或实践报告末尾附上简明透明的工具使用说明，展示严谨治学态度。",
        ],
        "declarationTemplate": (
            f"【人工智能工具辅助说明】\n"
            f"本成果（所属类型：{req.course_type}）在撰写与调试阶段合理使用了 {req.tool_name} 进行“{text[:100]}”等合规辅助工作。"
            f"成果的核心设计、算法实现、文字撰写与最终审定均由本人独立完成，已留存迭代记录备查。\n"
            f"声明人：广西大学学生  日期：{today_str}"
        ),
    }
