package com.xinjigongming.paymonitor

object PaymentParser {
    // 汇总 / 日报 / 营销 / 报表类关键词：命中任意一个直接丢弃，不解析金额、不发回调
    private val summaryKeywords = listOf(
        "经营收款日报",
        "日报",
        "昨日收款",
        "今日收款",
        "总计",
        "汇总",
        "经营分析",
        "全部报表",
        "经营账本",
        "提现免费额度",
        "收款助手提醒",
        "奖励",
        "活动",
        "待领取",
        "月报",
        "周报"
    )

    // “共 3 笔”“3 笔”这类笔数统计，同样视为汇总
    private val countPattern = Regex("[0-9]+\\s*笔")

    private val negativeWords = listOf("退款", "支出", "付款成功", "转账给", "已支付")

    // 真实单笔收款特征：必须命中至少一个
    private val singlePaymentWords = listOf(
        "收款金额",
        "收款成功",
        "成功收款",
        "已收款",
        "已存入经营账户",
        "微信支付收款",
        "支付宝收款",
        "到账",
        "二维码收款",
        "经营收款"
    )

    private val amountPatterns = listOf(
        // 1. 单笔字段“收款金额 ¥1.00”优先级最高
        Regex("收款金额\\s*[:：]?\\s*[¥￥]?\\s*([0-9]+(?:\\.[0-9]{1,2})?)"),
        // 2. 带货币符号的金额
        Regex("[¥￥]\\s*([0-9]+(?:\\.[0-9]{1,2})?)"),
        // 3. 带“元”单位的金额
        Regex("([0-9]+(?:\\.[0-9]{1,2})?)\\s*元"),
        // 4. 兜底：紧跟“到账 / 收款”等单笔字段的裸金额
        Regex(
            "(?:已存入经营账户|收款成功|成功收款|已收款|到账|微信支付收款|支付宝收款|二维码收款|经营收款|收款)" +
                "\\s*(?:金额)?\\s*[:：]?\\s*([0-9]+(?:\\.[0-9]{1,2})?)"
        )
    )

    /** 命中汇总 / 日报类关键词时返回命中的关键词，否则返回 null。 */
    fun summaryReason(raw: String): String? {
        summaryKeywords.firstOrNull { raw.contains(it) }?.let { return it }
        if (countPattern.containsMatchIn(raw)) return "笔数统计"
        return null
    }

    fun isSummaryNotification(raw: String): Boolean = summaryReason(raw) != null

    /** 是否是“看起来像收款”的通知，仅用于控制日志噪音（聊天消息不入日志）。 */
    fun looksPaymentRelated(raw: String): Boolean =
        raw.contains("收款") || raw.contains("¥") || raw.contains("￥") ||
            raw.contains("到账") || raw.contains("经营") || raw.contains("笔")

    /** 是否为真实单笔收款通知：先排除汇总/日报，再要求命中单笔收款特征。 */
    fun isSinglePaymentNotification(raw: String): Boolean {
        if (isSummaryNotification(raw)) return false
        if (negativeWords.any(raw::contains)) return false
        return singlePaymentWords.any(raw::contains)
    }

    // 兼容旧调用
    fun isPaymentNotification(raw: String): Boolean = isSinglePaymentNotification(raw)

    fun extractAmount(raw: String): Int? {
        if (isSummaryNotification(raw)) return null
        for (pattern in amountPatterns) {
            val value = pattern.find(raw)?.groupValues?.getOrNull(1) ?: continue
            val fen = yuanToFen(value)
            if (fen != null && fen > 0) return fen
        }
        return null
    }

    fun amountYuan(amount: Int): String = "${amount / 100}.${(amount % 100).toString().padStart(2, '0')}"

    private fun yuanToFen(value: String): Int? {
        val parts = value.split('.')
        val yuan = parts[0].toLongOrNull() ?: return null
        val decimal = ((parts.getOrNull(1) ?: "") + "00").substring(0, 2).toLongOrNull() ?: return null
        val result = yuan * 100 + decimal
        return if (result in 1L..Int.MAX_VALUE.toLong()) result.toInt() else null
    }
}
