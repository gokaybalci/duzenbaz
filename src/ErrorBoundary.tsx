import { Component, type ErrorInfo, type ReactNode } from 'react'
import { t } from './i18n'
import { resetWorkingCopy } from './store'

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) { return { error } }

  componentDidCatch(error: Error, info: ErrorInfo) { console.error(error, info.componentStack) }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className="stack" style={{ maxWidth: 520, margin: '12vh auto', padding: 16 }}>
        <h2>{t('Something went wrong')}</h2>
        <p>{t('The project in the working copy could not be shown. Files you saved are not touched.')}</p>
        <code>{error.message}</code>
        <div className="row">
          <button className="btn" onClick={() => location.reload()}>{t('Try again')}</button>
          <button className="btn danger" onClick={() => { resetWorkingCopy(); location.reload() }}>{t('Discard the working copy and start empty')}</button>
        </div>
      </div>
    )
  }
}
