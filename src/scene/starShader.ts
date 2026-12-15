/**
 * Yıldız noktaları için ortak shader.
 * Görünür parlaklık (kadir) → nokta boyutu ve ışık şiddeti. Göz parlaklığı logaritmik algıladığı için
 * eğri bilerek yumuşatıldı: 6,5 kadirlik sönük yıldızlar da seçilebilir kalır, Sirius patlamaz.
 *
 * MAP tanımlıysa parlaklık, yıldızın mutlak parlaklığından ve kameraya o anki uzaklığından hesaplanır
 * (yıldız haritasında yıldızlar arasında uçarken parlaklıklar gerçekçi biçimde değişir).
 */
const common = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute vec3 color;
  varying vec3 vColor;
  uniform float uPixelRatio;
  uniform float uScale;
  uniform float uLimit;

  void starFromMag(float m) {
    float bright = pow(10.0, -0.26 * (m - 2.2));
    vColor = color * clamp(0.14 + bright, 0.0, 3.0);
    gl_PointSize = clamp(2.0 + (6.5 - m) * 1.05, 1.6, 30.0) * uPixelRatio * uScale;
  }
`

export const skyVertex = /* glsl */ `
  ${common}
  attribute float mag;
  // Teleskobun ışık toplama gücü: yıldızlar bu kadar kadir parlak görünür (çıplak gözde 0)
  uniform float uBoost;
  void main() {
    starFromMag(mag - uBoost);
    // Işık kirliliği: görülebilen en sönük yıldızdan (uLimit) sönükler kaybolur
    vColor *= smoothstep(uLimit + 0.6, uLimit - 0.4, mag);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }
`

export const mapVertex = /* glsl */ `
  ${common}
  attribute float absmag;
  uniform vec3 uCam;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float dpc = max(distance(wp.xyz, uCam), 1e-5) / 3.26156;
    float m = absmag + 5.0 * log(dpc) / log(10.0) - 5.0;
    // Harita okunurluğu: çıplak gözle görülmeyecek kadar sönük yıldızlar da soluk birer nokta olarak kalır
    if (m > 7.0) m = 7.0 + (m - 7.0) * 0.3;
    starFromMag(m);
    gl_Position = projectionMatrix * viewMatrix * wp;
    #include <logdepthbuf_vertex>
  }
`

export const starFragment = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec3 vColor;
  void main() {
    #include <logdepthbuf_fragment>
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a = a * a;
    gl_FragColor = vec4(vColor * a, a);
  }
`
