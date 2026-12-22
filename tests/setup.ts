import { reconnectDelays } from '../packages/creator/src/agent-runtime/connectivity'

// 断线用例不等真实的重连间隔。
reconnectDelays.splice(0, reconnectDelays.length, 250, 500)
