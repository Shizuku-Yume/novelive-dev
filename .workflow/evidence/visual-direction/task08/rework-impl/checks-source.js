// 页面内执行的程序化健康检查（纯 JS，无 TS 语法、无模块依赖）。
// 由 Node 侧 readFile 后以字符串传给 page.evaluate——tsx/esbuild 的 __name
// 助手不会污染页面上下文。返回结构化结果（每类最多 40 条）。
function runChecksInPage() {
	var result = {
		overflow: [],
		outsideViewport: [],
		nativeScrollbars: [],
		missingI18n: [],
		clippedText: [],
		overlaps: [],
	}

	function selectorFor(el) {
		if (el.id) return '#' + el.id
		var testid = el.getAttribute('data-testid')
		if (testid) return '[data-testid="' + testid + '"]'
		var parts = []
		var node = el
		while (node && node !== document.body && parts.length < 4) {
			var part = node.tagName.toLowerCase()
			var cls = ((node.getAttribute('class') || '').trim().split(/\s+/))[0]
			if (cls) part += '.' + cls
			var parent = node.parentElement
			if (parent) {
				var sameTag = Array.prototype.filter.call(parent.children, function (c) {
					return c.tagName === node.tagName
				})
				if (sameTag.length > 1) part += ':nth-of-type(' + (sameTag.indexOf(node) + 1) + ')'
			}
			parts.unshift(part)
			node = parent
		}
		return parts.join('>')
	}

	function textSample(el) {
		return (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60)
	}

	var vw = window.innerWidth

	// 1. 横向溢出元素（豁免设计内横向滚动 strip 的内容）。
	var horizontalStrips = []
	Array.prototype.forEach.call(document.querySelectorAll('*'), function (el) {
		var style = getComputedStyle(el)
		if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1)
			horizontalStrips.push(el)
	})
	function inStrip(el) {
		for (var i = 0; i < horizontalStrips.length; i++)
			if (horizontalStrips[i] === el || horizontalStrips[i].contains(el)) return true
		return false
	}
	Array.prototype.forEach.call(document.querySelectorAll('body *'), function (el) {
		var rect = el.getBoundingClientRect()
		if (rect.width === 0 || rect.height === 0) return
		if (inStrip(el)) return
		if (rect.right > vw + 4 && rect.left < vw + 4) {
			var style = getComputedStyle(el)
			if (style.visibility === 'hidden' || style.display === 'none') return
			result.overflow.push({
				kind: 'horizontal-overflow',
				selector: selectorFor(el),
				text: textSample(el),
				detail: 'right=' + Math.round(rect.right) + ' > vw=' + vw + ', width=' + Math.round(rect.width),
			})
		}
	})

	// 2. 页面级横向滚动。
	var docOverflow = document.documentElement.scrollWidth - vw
	if (docOverflow > 2)
		result.overflow.push({
			kind: 'document-horizontal-scroll',
			selector: 'html',
			detail: 'scrollWidth 超出视口 ' + docOverflow + 'px',
		})

	// 3. 视口右缘外可见元素。
	Array.prototype.forEach.call(document.querySelectorAll('body *'), function (el) {
		if (el.getAttribute('aria-hidden') === 'true') return
		var rect = el.getBoundingClientRect()
		if (rect.width < 20 || rect.height < 20) return
		var style = getComputedStyle(el)
		if (style.visibility === 'hidden' || style.display === 'none') return
		if (parseFloat(style.opacity) === 0) return
		if (rect.left >= vw + 2 && rect.width > 0) {
			result.outsideViewport.push({
				kind: 'outside-right',
				selector: selectorFor(el),
				text: textSample(el),
				detail: 'left=' + Math.round(rect.left) + ' >= vw=' + vw,
			})
		}
	})

	// 4. 原生滚动条：可纵向溢出、非 overlay 家族、非 textarea thin 豁免。
	Array.prototype.forEach.call(document.querySelectorAll('body *'), function (el) {
		var style = getComputedStyle(el)
		if (style.overflowY !== 'auto' && style.overflowY !== 'scroll') return
		if (el.scrollHeight <= el.clientHeight + 1) return
		var isTextarea = el.tagName === 'TEXTAREA'
		var classes = el.getAttribute('class') || ''
		var overlayish =
			/nl-scroll|scroll-area|scrollarea|overlay/i.test(classes) ||
			el.hasAttribute('data-scroll-viewport') ||
			!!el.closest('[data-scroll-viewport]') ||
			style.scrollbarWidth === 'none'
		if (overlayish) return
		if (isTextarea && style.scrollbarWidth === 'thin') return
		var width = el.offsetWidth - el.clientWidth
		if (width >= 4 || style.scrollbarWidth === 'auto') {
			result.nativeScrollbars.push({
				kind: 'native-scrollbar',
				selector: selectorFor(el),
				text: textSample(el),
				detail: 'overflow-y=' + style.overflowY + ', scrollbar-width=' + style.scrollbarWidth + ', gutter~' + width + 'px',
			})
		}
	})

	// 5. 缺失 i18n 键：可见文本呈现键形状 a.b.c。
	var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
	var keyPattern = /^[a-z][a-zA-Z0-9]*(\.[a-zA-Z0-9]+){1,5}$/
	var textNode = walker.nextNode()
	while (textNode) {
		var text = (textNode.textContent || '').trim()
		if (text.length > 3 && text.length < 90 && keyPattern.test(text)) {
			var parent = textNode.parentElement
			if (parent) {
				var st = getComputedStyle(parent)
				if (st.display !== 'none' && st.visibility !== 'hidden') {
					result.missingI18n.push({
						kind: 'missing-i18n',
						selector: selectorFor(parent),
						text: text,
					})
				}
			}
		}
		textNode = walker.nextNode()
	}

	// 6. 文本截断：单行省略或 hidden 裁剪且有真实文本。
	Array.prototype.forEach.call(
		document.querySelectorAll('p, span, h1, h2, h3, h4, button, a, label, li, td, th, div'),
		function (el) {
			var text = (el.textContent || '').trim()
			if (!text) return
			var style = getComputedStyle(el)
			if (style.display === 'none' || style.visibility === 'hidden') return
			if (/inset/.test(style.clipPath || '')) return
			var clippedX =
				el.scrollWidth > el.clientWidth + 2 &&
				(style.overflowX === 'hidden' || style.textOverflow === 'ellipsis')
			var clippedY = el.scrollHeight > el.clientHeight + 4 && style.overflowY === 'hidden'
			if (!clippedX && !clippedY) return
			if (inStrip(el)) return
			result.clippedText.push({
				kind: clippedX ? 'clipped-x' : 'clipped-y',
				selector: selectorFor(el),
				text: textSample(el),
				detail: 'scroll=' + el.scrollWidth + 'x' + el.scrollHeight + ' client=' + el.clientWidth + 'x' + el.clientHeight,
			})
		},
	)

	// 7. 交互组件同层意外重叠（按可见裁剪区域判定——滚动容器里滚出视口的
	// 部分几何上与页头重叠但视觉被裁剪，不是缺陷）。
	function visibleClip(el) {
		var rect = el.getBoundingClientRect()
		var clip = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
		var node = el.parentElement
		while (node && node !== document.body) {
			var st = getComputedStyle(node)
			var clips = /hidden|scroll|auto|clip/.test(st.overflow) ||
				/hidden|scroll|auto|clip/.test(st.overflowY) ||
				/hidden|scroll|auto|clip/.test(st.overflowX)
			if (clips) {
				var nr = node.getBoundingClientRect()
				clip.left = Math.max(clip.left, nr.left)
				clip.top = Math.max(clip.top, nr.top)
				clip.right = Math.min(clip.right, nr.right)
				clip.bottom = Math.min(clip.bottom, nr.bottom)
			}
			node = node.parentElement
		}
		return clip
	}
	var interactive = Array.prototype.filter.call(
		document.querySelectorAll('[data-testid], [role="dialog"], [role="complementary"]'),
		function (el) {
			var style = getComputedStyle(el)
			var rect = el.getBoundingClientRect()
			return (
				style.display !== 'none' &&
				style.visibility !== 'hidden' &&
				parseFloat(style.opacity) > 0 &&
				rect.width > 8 &&
				rect.height > 8
			)
		},
	)
	for (var i = 0; i < interactive.length; i++) {
		for (var j = i + 1; j < interactive.length; j++) {
			var a = interactive[i]
			var b = interactive[j]
			if (a.contains(b) || b.contains(a)) continue
			var ra = visibleClip(a)
			var rb = visibleClip(b)
			var overlapX = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left)
			var overlapY = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top)
			if (overlapX > 24 && overlapY > 24) {
				var effZ = function (el) {
					var node = el
					while (node && node !== document.body) {
						var st = getComputedStyle(node)
						var z = parseInt(st.zIndex, 10)
						if (!isNaN(z) && st.position !== 'static') return z
						node = node.parentElement
					}
					return 0
				}
				var za = effZ(a)
				var zb = effZ(b)
				if (za !== zb) continue
				result.overlaps.push({
					kind: 'overlap',
					selector: selectorFor(a) + ' ∩ ' + selectorFor(b),
					detail: 'overlap ' + Math.round(overlapX) + 'x' + Math.round(overlapY) + 'px',
				})
			}
		}
	}

	for (var key in result) result[key] = result[key].slice(0, 40)
	return result
}
