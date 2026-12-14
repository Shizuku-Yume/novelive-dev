import { useCallback, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

export function useShellNavigation() {
	const { pathname } = useLocation()
	const navigate = useNavigate()
	const positions = useRef(new Map<string, Map<string, number>>())
	const content = useRef<HTMLElement>(null)
	const remember = useCallback(() => {
		const areas = content.current?.querySelectorAll<HTMLElement>(
			'[data-scroll-viewport]',
		)
		if (!areas) return
		const saved = new Map<string, number>()
		for (const [index, area] of Array.from(areas).entries())
			saved.set(area.dataset.testid ?? String(index), area.scrollTop)
		positions.current.set(pathname, saved)
	}, [pathname])
	useLayoutEffect(() => {
		const saved = positions.current.get(pathname)
		const areas = content.current?.querySelectorAll<HTMLElement>(
			'[data-scroll-viewport]',
		)
		if (!areas) return
		for (const [index, area] of Array.from(areas).entries())
			area.scrollTop = saved?.get(area.dataset.testid ?? String(index)) ?? 0
	}, [pathname])
	const go = useCallback(
		(to: string) => {
			remember()
			navigate(to)
		},
		[navigate, remember],
	)
	return { content, go, remember }
}
