import { obj, str, union, compile } from '@earendil-works/pi-schema'

const schema = union([
	obj({ workId: str({ minLength: 1 }) }),
	obj({ workId: str({ minLength: 1 }), cardId: str(), costumeId: str() }),
])
const v = compile(schema)
for (const input of [
	{ workId: 'w' },
	{ workId: 'w', cardId: 'c', costumeId: 'x' },
	{ workId: 'w', cardId: 'c' },
	{ workId: 'w', costumeId: 'x' },
]) {
	const r = v.parse(input)
	console.log(JSON.stringify(input), '=>', r.ok ? 'ACCEPT' : 'reject')
}
