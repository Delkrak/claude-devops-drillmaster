import { useState } from 'react'
import { timeOfDay } from '../../time'
import type { WorkItemPage } from '../../types'
import { LabelChips, LabelRecords } from '../../ui/item/Labels'
import { DeeperButton } from '../../ui/item/route'
import { labelRecordWords, labelsTip, labelValueWords } from '../labelWords'

/** A work item's labels, each as reported or not reported yet, and Drillmaster's label checks and the refusals, opened on demand. */
export function ItemLabels({ labels, records }: { labels: WorkItemPage['labels']; records: WorkItemPage['label_records'] }) {
  const [showRecords, setShowRecords] = useState(false)
  if (labels.length === 0 && records.length === 0) return null
  return (
    <>
      {labels.length > 0 && (
        <LabelChips
          labels={labels.map((label) => ({ name: label.name, value: labelValueWords(label.value), tip: labelsTip(label), missing: label.value === null, reportedFalse: label.value === false }))}
        />
      )}
      {records.length > 0 && (
        <div>
          <DeeperButton active={showRecords} onOpen={() => setShowRecords((shown) => !shown)}>
            label checks · {records.length} ›
          </DeeperButton>
        </div>
      )}
      {showRecords && <LabelRecords records={records.map((record, index) => ({ key: `${record.at}-${index}`, time: timeOfDay(record.at), ...labelRecordWords(record) }))} />}
    </>
  )
}
