import { Component, type ReactNode } from 'react'
import { useT } from '../i18n'

/** Tarayıcı WebGL bağlamı açabiliyor mu? */
export function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null
    // Deneme bağlamını hemen bırak: tarayıcıların açık bağlam sayısı sınırlıdır
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}

export function WebGLError() {
  const t = useT()
  return (
    <div className="webgl-error">
      <div className="panel">
        <h2>{t('webglTitle')}</h2>
        <p>{t('webglBody')}</p>
        <button className="on" onClick={() => location.reload()}>{t('reload')}</button>
      </div>
    </div>
  )
}

/** 3B sahne oluşturulurken hata çıkarsa (ör. WebGL bağlamı engellendi) boş ekran yerine açıklama gösterir */
export class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  private onLost = () => this.setState({ failed: true })
  componentDidMount() {
    window.addEventListener('evren:webgl-lost', this.onLost)
  }
  componentWillUnmount() {
    window.removeEventListener('evren:webgl-lost', this.onLost)
  }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.error('3B sahne başlatılamadı:', error)
  }
  render() {
    return this.state.failed ? <WebGLError /> : this.props.children
  }
}
