package com.xinjigongming.paymonitor

object PaymentParser {
    private val negativeWords = listOf("退款", "支出", "付款成功", "转账给", "已支付")
    private val positiveWords = listOf("收款", "到账", "已收款", "成功收款", "经营收款", "二维码收款", "支付宝到账")
    private val amountPatterns = listOf(
        Regex("[¥￥]\\s*([0-9]+(?:\\.[0-9]{1,2})?)"),
        Regex("([0-9]+(?:\\.[0-9]{1,2})?)\\s*元"),
        Regex("(?:成功收款|已收款|经营收款|二维码收款|收款|到账)\\s*(?:金额)?\\s*[:：]?\\s*([0-9]+(?:\\.[0-9]{1,2})?)")
    )

    fun isPaymentNotification(raw: String): Boolean {
        if (negativeWords.any(raw::contains)) return false
        return positiveWords.any(raw::contains)
    }

    fun extractAmount(raw: String): Int? {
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
