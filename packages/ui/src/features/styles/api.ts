import type {
	StyleDto,
	StyleLibraryProgressEvent,
} from '@novelive/creator/contract'
import { useCallback, useEffect, useRef, useState } from 'react'
import { humanizeError } from '../../format/errors'
import { call, onCreatorEvent } from '../studio'

export { call }
export type Progress = StyleLibraryProgressEvent['payload']
export function useStyles(id?: string) {
	const [styles, set] = useState<StyleDto[]>()
	const [progress, track] = useState<Progress>()
	const [error, fail] = useState<string>()
	const version = useRef(0)
	const refresh = useCallback(async () => {
		const v = ++version.current
		try {
			const result = await call('styleLibrary.list', {})
			if (v === version.current) {
				set(result.styles)
				fail(undefined)
			}
		} catch (e) {
			if (v === version.current) fail(humanizeError(e).message)
		}
	}, [])
	useEffect(() => {
		void refresh()
		const stop = onCreatorEvent(({ event }) => {
			if (
				event.type === 'styleLibrary.changed' &&
				(!id || event.payload.styleId === id)
			)
				void refresh()
			if (
				event.type === 'styleLibrary.progress' &&
				event.payload.styleId === id
			) {
				track(event.payload)
				if (
					event.payload.imagesDone === undefined ||
					event.payload.state !== 'running'
				)
					void refresh()
			}
		})
		return () => {
			version.current++
			stop()
		}
	}, [id, refresh])
	return { styles, error, refresh, progress }
}
export async function imageFile(file: File) {
	const bytes = new Uint8Array(await file.arrayBuffer())
	let binary = ''
	for (let i = 0; i < bytes.length; i += 0x8000)
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
	return { fileName: file.name, bytesBase64: btoa(binary) }
}
