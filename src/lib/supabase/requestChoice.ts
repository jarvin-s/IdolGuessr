import { AsyncLocalStorage } from 'node:async_hooks'

const storage = new AsyncLocalStorage<boolean>()

type BoundReader = () => boolean | undefined

const globalReaders = globalThis as typeof globalThis & {
    __idolguessrReadBoundUsesTestDatabase?: BoundReader
}

globalReaders.__idolguessrReadBoundUsesTestDatabase = () => storage.getStore()

export function bindUsesTestDatabase(value: boolean) {
    storage.enterWith(value)
}

export function readBoundUsesTestDatabase(): boolean | undefined {
    return storage.getStore()
}
