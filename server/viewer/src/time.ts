// Times as Owner reads them, in UTC like the run they come from.

export const dayAndTime = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })

export const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export const timeOfDay = (iso: string) => iso.slice(11, 16)

export const timeWithSeconds = (iso: string) => iso.slice(11, 19)
