import { TRANSFER_NOTE_WARNING, TRANSFER_SCREENSHOT_HINT } from '@/lib/transfer-note-warning'

export default function TransferNoteWarning() {
  return (
    <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
      <p className="text-base font-black leading-7 text-red-700">{TRANSFER_NOTE_WARNING}</p>
      <p className="mt-2 text-sm font-semibold leading-6 text-apple-gray-700">{TRANSFER_SCREENSHOT_HINT}</p>
    </div>
  )
}
