import { useSyncExternalStore } from 'react'
import danger from '../../assets/danger-18465_256.gif'
import {
  closeError,
  getErrors,
  subscribeToErrors,
} from '../../shared/errors/error-store'
import styles from './ErrorToastStack.module.css'

export function ErrorToastStack() {
  const errors = useSyncExternalStore(subscribeToErrors, getErrors, getErrors)

  return (
    <div
      className={styles.viewport}
      aria-live="assertive"
      aria-label="Уведомления об ошибках"
    >
      {errors.map((error) => (
        <button
          className={styles.toast}
          key={error.id}
          type="button"
          title="Закрыть уведомление"
          onClick={() => closeError(error.id)}
        >
          <div className={styles.danger} aria-hidden="true">
            <img src={danger} alt="" />
          </div>

          <div className={styles.content}>
            <strong>{error.title}</strong>
            <p>{error.description}</p>
          </div>
        </button>
      ))}
    </div>
  )
}
