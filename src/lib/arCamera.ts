// "Göğe tut" modunda telefonun arka kamerasından canlı görüntü: gökyüzü bu görüntünün üzerine çizilir.
// Görüntü yalnızca tarayıcıda gösterilir; hiçbir yere gönderilmez ya da kaydedilmez.

export const arCamera = {
  video: null as HTMLVideoElement | null,
  stream: null as MediaStream | null,
}

export const cameraSupported = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

/** Arka kamerayı açar; izin verilmezse ya da kamera yoksa false */
export async function startCamera(): Promise<boolean> {
  if (arCamera.video) return true
  if (!cameraSupported()) return false
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    })
    const video = document.createElement('video')
    video.playsInline = true
    video.muted = true
    video.srcObject = stream
    await video.play()
    arCamera.video = video
    arCamera.stream = stream
    return true
  } catch {
    return false
  }
}

export function stopCamera() {
  arCamera.stream?.getTracks().forEach((t) => t.stop())
  if (arCamera.video) arCamera.video.srcObject = null
  arCamera.video = null
  arCamera.stream = null
}
