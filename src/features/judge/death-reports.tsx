import { CreateButton } from '@/components/create-button'
import { Button } from '@/components/ui/button'
import { AlertDialog } from '@base-ui/react/alert-dialog'
import { Trash2 } from '@/components/icons'
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import type { GameAction } from './game'
import { placeOf, playerLabel, type Game, type Report } from './game-state'
import { PlayerPicker } from './player-picker'

const fields = [
  ['red', 'Красные'],
  ['black', 'Чёрные'],
  ['sheriff', 'Шериф'],
] as const

type SendReportAction = (
  action: GameAction,
  onComplete?: (accepted: boolean) => void,
) => void

function ReportNotes({
  report,
  player,
  send,
}: {
  report: Report
  player: string
  send: SendReportAction
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const pending = useRef<string | null>(null)

  const save = useCallback(() => {
    if (draft === null || draft === pending.current) return
    if (pending.current === null && draft === report.notes) {
      setDraft(null)
      setFailed(false)
      return
    }
    pending.current = draft
    send(
      { type: 'reportNotes', id: report.player, notes: draft },
      (accepted) => {
        if (pending.current !== draft) return
        pending.current = null
        setFailed(!accepted)
        if (accepted)
          setDraft((current) => (current === draft ? null : current))
      },
    )
  }, [draft, report.notes, report.player, send])

  useEffect(() => {
    if (draft === null || failed) return
    const timeout = window.setTimeout(save, 700)
    return () => window.clearTimeout(timeout)
  }, [draft, failed, save])

  return (
    <>
      <textarea
        className="judge-field judge-report-notes"
        aria-label={'Заметки к протоколу ' + player}
        placeholder="Заметки к протоколу"
        rows={1}
        maxLength={2000}
        value={draft ?? report.notes}
        onChange={(event) => {
          setFailed(false)
          setDraft(event.currentTarget.value)
        }}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault()
            save()
          }
        }}
      />
      {failed && (
        <span role="alert">
          Не удалось сохранить. Нажмите Ctrl + Enter, чтобы повторить.
        </span>
      )}
    </>
  )
}

function DeleteReport({
  player,
  onDelete,
}: {
  player: string
  onDelete: () => void
}) {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger
        className="judge-icon-button"
        aria-label={'Удалить протокол ' + player}
      >
        <Trash2 aria-hidden="true" />
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="judge-backdrop" />
        <AlertDialog.Popup className="judge-dialog">
          <AlertDialog.Title>Удалить протокол?</AlertDialog.Title>
          <AlertDialog.Description>
            Протокол игрока {player} и его заметки будут удалены.
          </AlertDialog.Description>
          <div className="judge-controls">
            <AlertDialog.Close className="judge-compact judge-secondary">
              Отмена
            </AlertDialog.Close>
            <AlertDialog.Close
              className="judge-compact judge-primary"
              onClick={onDelete}
            >
              Удалить
            </AlertDialog.Close>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

export function DeathReports({
  game,
  send,
}: {
  game: Game
  send: SendReportAction
}) {
  const [owner, setOwner] = useState('')
  const [edit, setEdit] = useState<{
    id: number
    field: 'red' | 'black' | 'sheriff'
  } | null>(null)
  const reports = game.visibleReports
  const owners = game.players.filter(
    (p) => !reports.some((report) => report.player === p.seat),
  )

  return (
    <div className="judge-section judge-side-content">
      <form
        className="judge-report-form"
        onSubmit={(event) => {
          event.preventDefault()
          if (!owner) return
          send({ type: 'addReport', id: Number(owner) })
          setEdit({ id: Number(owner), field: 'red' })
          setOwner('')
        }}
      >
        <select
          className="judge-field"
          aria-label="Игрок для ручного протокола"
          value={owner}
          onChange={(event) => setOwner(event.currentTarget.value)}
        >
          <option value="">Номер игрока</option>
          {owners.map((p) => (
            <option key={p.seat} value={p.seat}>
              {playerLabel(game, p.seat)}
            </option>
          ))}
        </select>
        <CreateButton
          type="submit"
          disabled={!owners.some((p) => p.seat === Number(owner))}
        >
          Добавить протокол
        </CreateButton>
      </form>
      {reports.length === 0 ? (
        <p className="judge-muted">Протоколов пока нет.</p>
      ) : (
        <table className="judge-reports-table">
          <thead>
            <tr>
              <th scope="col">№</th>
              {fields.map(([field, label]) => (
                <th key={field} scope="col" data-report-field={field}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {reports.map((report) => {
              const id = report.player
              const night = game.playerViews[id].shotNight
              const title = playerLabel(game, id)
              const activeField = edit?.id === id ? edit.field : null
              return (
                <Fragment key={id}>
                  <tr>
                    <th scope="row" title={title}>
                      №{placeOf(game, id)}
                      <small>
                        {night >= 0
                          ? 'Ночь ' + (night + 1)
                          : report.manual
                            ? 'Вручную'
                            : 'Отстрел изменён'}
                      </small>
                      <DeleteReport
                        player={title}
                        onDelete={() => {
                          send({ type: 'deleteReport', id })
                          if (edit?.id === id) setEdit(null)
                        }}
                      />
                    </th>
                    {fields.map(([field, label]) => {
                      const ids =
                        field === 'sheriff'
                          ? report.sheriff === null
                            ? []
                            : [report.sheriff]
                          : report[field]
                      return (
                        <td key={field} data-report-field={field}>
                          <Button
                            className="judge-compact judge-secondary judge-report-picks"
                            data-filled={ids.length > 0}
                            aria-label={label + ', протокол ' + title}
                            aria-expanded={activeField === field}
                            onClick={() =>
                              setEdit(
                                activeField === field ? null : { id, field },
                              )
                            }
                          >
                            {ids
                              .map((pick) => placeOf(game, pick))
                              .join(', ') || '—'}
                          </Button>
                        </td>
                      )
                    })}
                  </tr>
                  {activeField && (
                    <tr data-report-field={activeField}>
                      <td colSpan={4}>
                        <PlayerPicker
                          key={activeField}
                          game={game}
                          label={
                            fields.find(
                              ([field]) => field === activeField,
                            )?.[1] ?? ''
                          }
                          chosen={
                            activeField === 'sheriff'
                              ? report.sheriff === null
                                ? []
                                : [report.sheriff]
                              : report[activeField]
                          }
                          limit={activeField === 'sheriff' ? 1 : 10}
                          onChange={(picks, done) =>
                            send(
                              {
                                type: 'reportPicks',
                                id,
                                field: activeField,
                                picks,
                              },
                              done,
                            )
                          }
                          onClose={() => setEdit(null)}
                        />
                      </td>
                    </tr>
                  )}
                  <tr className="judge-report-note-row">
                    <td colSpan={4}>
                      <ReportNotes report={report} player={title} send={send} />
                    </td>
                  </tr>
                </Fragment>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}
