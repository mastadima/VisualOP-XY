(() => {
  const THREE = window.VisualOpXYThree;
  const canvas = document.getElementById("scene");
  const sceneStatus = document.getElementById("scene-status");
  const params = new URLSearchParams(window.location.search);
  const primary = params.get("primary") !== "false";
  const worldNames = {
    orbit: "Хроматические орбиты",
    aurora: "Полярное течение",
    resonance: "Гармонический цветок",
    tunnel: "Призма глубины",
    lattice: "Резонансная сетка",
    liquid: "Жидкий спектр",
    nebula: "Световая туманность",
    vortex: "Спектральный вихрь",
    pixel: "Пиксельный фосфор",
    oscilloscope: "Векторный осциллограф",
    plasma: "Жидкая плазма",
    pocket: "Карманный пиксель",
    lissajous: "Лиссажу-эхо",
    kaleidoscope: "Зеркальный резонанс",
    ribbons: "Объёмные ленты",
    radial: "Радиальный спектр"
  };
  const styleIds = Object.keys(worldNames);
  const styleMap = new Map(styleIds.map((name, index) => [name, index]));
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const renderTargets = Array.from(
    { length: 2 },
    () =>
      new THREE.WebGLRenderTarget(1, 1, {
        depthBuffer: false,
        stencilBuffer: false,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter
      })
  );
  let previousTargetIndex = 0;
  const outputScene = new THREE.Scene();
  const outputCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const outputUniforms = {
    uTexture: { value: renderTargets[0].texture },
    uResolution: {
      value: new THREE.Vector2(window.innerWidth, window.innerHeight)
    },
    uTime: { value: 0 },
    uAnalog: { value: 0 },
    uLow: { value: 0 },
    uHigh: { value: 0 },
    uBeat: { value: 0 }
  };
  const outputMaterial = new THREE.ShaderMaterial({
    uniforms: outputUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uTexture;
      uniform vec2 uResolution;
      uniform float uTime;
      uniform float uAnalog;
      uniform float uLow;
      uniform float uHigh;
      uniform float uBeat;
      const float PI = 3.14159265359;

      float hash(vec2 point) {
        return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
      }

      vec3 bloomSample(vec2 uv) {
        return max(texture2D(uTexture, uv).rgb - vec3(0.46), vec3(0.0));
      }

      void main() {
        vec3 source = texture2D(uTexture, vUv).rgb;
        vec3 color = source;
        if (uAnalog > 0.5) {
          float shift = (1.1 + uHigh * 1.3) / max(uResolution.x, 1.0);
          vec3 chromatic = vec3(
            texture2D(uTexture, vUv + vec2(shift, 0.0)).r,
            source.g,
            texture2D(uTexture, vUv - vec2(shift, 0.0)).b
          );
          float luminance = dot(source, vec3(0.2126, 0.7152, 0.0722));
          color = mix(
            source,
            chromatic,
            0.075 * smoothstep(0.12, 0.65, luminance)
          );

          vec2 glowStep = vec2(2.4) / max(uResolution, vec2(1.0));
          vec3 bloom =
            bloomSample(vUv + vec2(glowStep.x, 0.0)) +
            bloomSample(vUv - vec2(glowStep.x, 0.0)) +
            bloomSample(vUv + vec2(0.0, glowStep.y)) +
            bloomSample(vUv - vec2(0.0, glowStep.y)) +
            bloomSample(vUv + glowStep) +
            bloomSample(vUv - glowStep) +
            bloomSample(vUv + vec2(glowStep.x, -glowStep.y)) +
            bloomSample(vUv + vec2(-glowStep.x, glowStep.y));
          bloom *= 0.125;
          float highFlicker = 1.0 + uHigh * 0.035 * sin(
            uTime * 32.0 + hash(floor(vUv * uResolution)) * 6.28318
          );
          color += bloom * (0.2 + uLow * 0.1 + uBeat * 0.24) * highFlicker;

          float scanline = 0.985 + 0.015 *
            sin(vUv.y * uResolution.y * PI);
          color *= scanline;
          float noise = hash(floor(vUv * uResolution) + floor(uTime * 24.0));
          color += (noise - 0.5) * 0.007;
          float radius = length(
            (vUv - 0.5) * vec2(uResolution.x / uResolution.y, 1.0)
          );
          float vignette = 1.0 - smoothstep(0.48, 0.92, radius);
          color *= 0.92 + vignette * 0.08;
        }

        gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false,
    toneMapped: false
  });
  const outputMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    outputMaterial
  );
  outputMesh.frustumCulled = false;
  outputScene.add(outputMesh);
  const volumeRenderTarget = new THREE.WebGLRenderTarget(1, 1, {
    depthBuffer: true,
    stencilBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter
  });
  const volumeScene = new THREE.Scene();
  const volumeCamera = new THREE.PerspectiveCamera(
    42,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    20
  );
  volumeCamera.position.z = 3.2;
  const volumeOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({
      map: volumeRenderTarget.texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
  );
  volumeOverlay.visible = false;
  volumeOverlay.frustumCulled = false;
  volumeOverlay.renderOrder = 1;
  outputScene.add(volumeOverlay);
  const rendererClearColor = renderer.getClearColor(new THREE.Color()).clone();
  const rendererClearAlpha = renderer.getClearAlpha();
  const drawingBufferSize = new THREE.Vector2();
  function resizeTargets() {
    renderer.getDrawingBufferSize(drawingBufferSize);
    for (const target of renderTargets) {
      target.setSize(drawingBufferSize.x, drawingBufferSize.y);
    }
    outputUniforms.uResolution.value.copy(drawingBufferSize);
    volumeRenderTarget.setSize(drawingBufferSize.x, drawingBufferSize.y);
    volumeCamera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    volumeCamera.updateProjectionMatrix();
  }
  resizeTargets();

  const fullscreenScene = new THREE.Scene();
  const fullscreenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    uTime: { value: 0 },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uStyle: { value: 0 },
    uSeed: { value: 0 },
    uOverall: { value: 0 },
    uLow: { value: 0 },
    uMid: { value: 0 },
    uHigh: { value: 0 },
    uBeat: { value: 0 },
    uPitch: { value: 0.5 },
    uPitchConfidence: { value: 0 },
    uPreviousFrame: { value: renderTargets[previousTargetIndex].texture },
    uColorA: { value: new THREE.Color() },
    uColorB: { value: new THREE.Color() },
    uColorC: { value: new THREE.Color() },
    uSpectrum: { value: new Float32Array(48) },
    uWaveform: { value: new Float32Array(64) },
    uWaveformLeft: { value: new Float32Array(64) },
    uWaveformRight: { value: new Float32Array(64) }
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uAspect;
      uniform float uStyle;
      uniform float uSeed;
      uniform float uOverall;
      uniform float uLow;
      uniform float uMid;
      uniform float uHigh;
      uniform float uBeat;
      uniform float uPitch;
      uniform float uPitchConfidence;
      uniform sampler2D uPreviousFrame;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uColorC;
      uniform float uSpectrum[48];
      uniform float uWaveform[64];
      uniform float uWaveformLeft[64];
      uniform float uWaveformRight[64];

      const float PI = 3.14159265359;
      const float TAU = 6.28318530718;

      float line(float distanceToLine, float width) {
        return 1.0 - smoothstep(width, width * 2.4, abs(distanceToLine));
      }

      float segmentDistance(vec2 point, vec2 start, vec2 end) {
        vec2 segment = end - start;
        float factor = clamp(
          dot(point - start, segment) / max(dot(segment, segment), 0.00001),
          0.0,
          1.0
        );
        return length(point - start - segment * factor);
      }

      float hash(vec2 point) {
        return fract(sin(dot(point, vec2(127.1, 311.7)) + uSeed) * 43758.5453);
      }

      float readSpectrum(float position) {
        float scaled = clamp(position, 0.0, 0.999) * 47.0;
        int first = int(floor(scaled));
        int second = min(first + 1, 47);
        return mix(uSpectrum[first], uSpectrum[second], fract(scaled));
      }

      float catmullRom(float a, float b, float c, float d, float blend) {
        float blendSquared = blend * blend;
        float blendCubed = blendSquared * blend;
        return 0.5 * (
          2.0 * b +
          (-a + c) * blend +
          (2.0 * a - 5.0 * b + 4.0 * c - d) * blendSquared +
          (-a + 3.0 * b - 3.0 * c + d) * blendCubed
        );
      }

      float readWaveform(float position) {
        float scaled = clamp(position, 0.0, 0.999) * 63.0;
        int center = int(floor(scaled));
        return catmullRom(
          uWaveform[max(center - 1, 0)],
          uWaveform[center],
          uWaveform[min(center + 1, 63)],
          uWaveform[min(center + 2, 63)],
          fract(scaled)
        );
      }

      float readWaveformLeft(float position) {
        float scaled = clamp(position, 0.0, 0.999) * 63.0;
        int center = int(floor(scaled));
        return catmullRom(
          uWaveformLeft[max(center - 1, 0)],
          uWaveformLeft[center],
          uWaveformLeft[min(center + 1, 63)],
          uWaveformLeft[min(center + 2, 63)],
          fract(scaled)
        );
      }

      float readWaveformRight(float position) {
        float scaled = clamp(position, 0.0, 0.999) * 63.0;
        int center = int(floor(scaled));
        return catmullRom(
          uWaveformRight[max(center - 1, 0)],
          uWaveformRight[center],
          uWaveformRight[min(center + 1, 63)],
          uWaveformRight[min(center + 2, 63)],
          fract(scaled)
        );
      }

      void main() {
        vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
        float radius = length(p);
        float angle = atan(p.y, p.x);
        float time = uTime * (0.42 + uOverall * 0.4);
        float variationA = hash(vec2(1.17, 7.31));
        float variationB = hash(vec2(5.43, 2.71));
        float phaseA = variationA * TAU;
        float phaseB = variationB * TAU;
        float angularAudio = readSpectrum(fract((angle + PI) / TAU));
        float radialAudio = readSpectrum(radius * 0.82);
        float waveform = readWaveform(fract((angle + PI) / TAU));
        float bass = uLow;
        float mid = uMid;
        float treble = uHigh;
        float pulse = uBeat;
        float energy = clamp(
          uOverall * 0.72 + bass * 0.25 + mid * 0.15 + treble * 0.1 + pulse * 0.15,
          0.0,
          1.35
        );
        float fieldA = 0.0;
        float fieldB = 0.0;
        float fieldC = 0.0;
        float spectrumLine = 0.0;

        if (uStyle < 0.5) {
          float orbit = radius - 0.25 - variationB * 0.045 -
            0.075 * sin(angle * (4.0 + floor(variationA * 4.0)) + phaseA + time * 0.65);
          fieldA = line(
            orbit - waveform * (0.04 + energy * 0.12) - bass * 0.08,
            0.006 + energy * 0.006
          );
          fieldB = line(
            radius - 0.44 - 0.025 * sin(angle * 3.0 + phaseB - time * 0.4),
            0.004
          );
          fieldC = line(
            sin(angle * (7.0 + floor(variationB * 5.0)) + radius * 10.0 - time * 0.45),
            0.025
          ) * 0.55;
          spectrumLine = line(
            radius - 0.39 - angularAudio * 0.09 - waveform * 0.025,
            0.005 + bass * 0.004
          );
        } else if (uStyle < 1.5) {
          for (int strand = 0; strand < 7; strand++) {
            float layer = float(strand);
            float wave = sin(
              p.x * (1.9 + variationA * 0.45 + layer * 0.19) +
              time * (0.42 + layer * 0.035) +
              sin(p.x * 1.25 + layer * 0.7 + phaseB) * 0.7
            );
            float center = (layer - 3.0) * (0.095 + variationB * 0.02) +
              wave * (0.12 + treble * 0.09 + energy * 0.08);
            fieldA += line(p.y - center, 0.0045 + energy * 0.003) *
              (1.0 - layer * 0.055);
          }
          fieldB = line(p.y - 0.38 * sin(p.x * 1.55 - time * 0.22), 0.006);
          fieldC = line(p.y + 0.32 * sin(p.x * 2.0 + time * 0.18 + 1.4), 0.005);
          float horizontalPosition = fract(p.x / uAspect + 0.5);
          float horizontalAudio = readSpectrum(horizontalPosition);
          spectrumLine = line(
            p.y - 0.32 * sin(p.x * 1.55 - time * 0.22) -
              (horizontalAudio - 0.35) * 0.12,
            0.006 + bass * 0.004
          );
        } else if (uStyle < 2.5) {
          float petalCount = 6.0 + floor(variationA * 5.0);
          float petals = cos(
            angle * petalCount + phaseA +
            0.6 * sin(radius * (4.0 + variationB * 2.0) - time * 0.4)
          );
          float flowerRadius = 0.32 + variationB * 0.055 +
            petals * (0.095 + energy * 0.12) + bass * 0.1 +
            waveform * (0.035 + energy * 0.08);
          fieldA = line(radius - flowerRadius, 0.007 + energy * 0.006);
          fieldB = line(radius - flowerRadius * 1.48, 0.004 + mid * 0.005);
          fieldC = line(
            sin(angle * (petalCount * 2.0) + radius * 8.0 + time * 0.3),
            0.025
          ) * 0.5;
          spectrumLine = line(
            radius - flowerRadius - (radialAudio - 0.35) * 0.055,
            0.005 + bass * 0.003
          );
        } else if (uStyle < 3.5) {
          float rings = sin(
            radius * (30.0 + variationA * 8.0) - time * 0.8 -
            radialAudio * (1.8 + energy * 2.6)
          );
          float spokes = sin(
            angle * (11.0 + floor(variationB * 8.0)) + radius * 5.0 +
            time * 0.18 + waveform * energy * 0.35
          );
          fieldA = line(rings, 0.028 + energy * 0.015);
          fieldB = line(spokes, 0.02 + mid * 0.012) *
            (1.0 - smoothstep(0.12, 0.9, radius));
          fieldC = line(radius - 0.72 - pulse * 0.1 - energy * 0.05, 0.005);
          spectrumLine = line(
            radius - 0.39 - radialAudio * 0.12 - waveform * 0.025,
            0.005 + bass * 0.004
          );
        } else if (uStyle < 4.5) {
          float warp = (0.12 + energy * 0.18) *
            sin(p.y * (2.5 + variationA) + phaseA + time * 0.35);
          float gridX = sin(
            (p.x + warp) * (9.0 + variationA * 4.0) + time * 0.12 +
            bass * 0.55
          );
          float gridY = sin(
            (p.y - warp) * (11.0 + variationB * 5.0) - time * 0.1 +
            treble * 0.6
          );
          fieldA = line(gridX, 0.027 + energy * 0.012);
          fieldB = line(gridY, 0.027 + energy * 0.012);
          fieldC = line(gridX * gridY, 0.02 + treble * 0.012) * 0.65;
          spectrumLine = line(
            gridX * gridY - (angularAudio - 0.35) * 0.48,
            0.02 + treble * 0.008
          );
        } else if (uStyle < 5.5) {
          for (int stream = 0; stream < 5; stream++) {
            float layer = float(stream);
            float flow = sin(
              p.x * (2.1 + variationA * 0.6 + layer * 0.42) +
              time * (0.3 + layer * 0.035) +
              sin(p.y * 2.0 + layer + phaseB) * 0.65
            );
            float contour = p.y + flow * (0.13 + bass * 0.14 + energy * 0.12) +
              (layer - 2.0) * 0.15 + waveform * (0.035 + energy * 0.06);
            fieldA += line(contour, 0.0045 + energy * 0.003) *
              (1.0 - layer * 0.07);
            spectrumLine += line(
              contour - (readSpectrum(fract(p.x / uAspect + 0.5)) - 0.35) * 0.1,
              0.005 + bass * 0.003
            ) * (1.0 - layer * 0.07) * 0.2;
          }
          fieldB = line(p.y + 0.3 * sin(p.x * 1.45 - time * 0.2), 0.005);
          fieldC = line(p.y - 0.28 * cos(p.x * 1.65 + time * 0.17), 0.004);
        } else if (uStyle < 6.5) {
          float cloud = sin(
            radius * (9.0 + variationA * 4.0) - time * 0.5 +
            sin(angle * (2.0 + variationB * 2.0) + phaseA + time * 0.15) *
              (1.4 + energy * 1.8)
          );
          float spiral = sin(
            angle * (4.0 + floor(variationA * 3.0)) -
            radius * (10.0 + variationB * 4.0) + time * 0.35 -
            radialAudio * energy * 2.2
          );
          fieldA = line(cloud, 0.045 + energy * 0.018) * 0.38;
          fieldB = line(spiral, 0.04 + energy * 0.012) * 0.42;
          fieldC = line(radius - 0.68 - 0.035 * sin(angle * 4.0 - time * 0.25), 0.006);
          spectrumLine = line(
            radius - 0.32 - radialAudio * 0.14 - pulse * 0.025,
            0.006 + bass * 0.004
          );
        } else if (uStyle < 7.5) {
          float spiral = sin(
            angle * (4.0 + floor(variationA * 4.0)) -
            radius * (13.0 + variationB * 5.0) + time * 0.42
          );
          float outer = sin(
            angle * (2.0 + floor(variationB * 4.0)) +
            radius * (7.0 + variationA * 4.0) - time * 0.24
          );
          fieldA = line(spiral, 0.035);
          fieldB = line(outer, 0.035) * 0.72;
          fieldC = line(radius - 0.26 - angularAudio * 0.13 - pulse * 0.035, 0.006);
          spectrumLine = line(
            spiral - (angularAudio - 0.35) * 0.42,
            0.035 + bass * 0.008
          );
        } else if (uStyle < 8.5) {
          vec2 gridSize = vec2(
            140.0 + floor(variationA * 41.0),
            78.0 + floor(variationB * 23.0)
          );
          vec2 cell = floor(vUv * gridSize);
          vec2 pixelUv = (cell + 0.5) / gridSize;
          vec2 pixelPoint = (pixelUv - 0.5) * vec2(uAspect, 1.0);
          float pixelSpectrum = readSpectrum(pixelUv.x);
          float pixelWave = readWaveform(pixelUv.x);
          float barTop = -0.26 + pixelSpectrum *
            (0.11 + bass * 0.11 + energy * 0.05);
          float pixelBars = step(-0.39, pixelPoint.y) * step(pixelPoint.y, barTop);
          float pixelTrace = 0.14 + pixelWave * (0.12 + energy * 0.1);
          fieldA = pixelBars * (0.68 + pixelSpectrum * 0.3);
          fieldB = line(pixelPoint.y - pixelTrace, 0.008) *
            (0.8 + energy * 0.4);
          fieldC = line(
            pixelPoint.y - 0.34 - 0.018 * sin(pixelPoint.x * 8.0 + time * 0.22),
            0.008
          ) * 0.38;
          spectrumLine = line(
            pixelPoint.y - pixelTrace - (pixelSpectrum - 0.35) * 0.045,
            0.008 + bass * 0.004
          );
        } else if (uStyle < 9.5) {
          float horizontal = fract(p.x / uAspect + 0.5);
          float channelScale = 0.34 + bass * 0.34 + energy * 0.08;
          float leftY = readWaveformLeft(horizontal) * channelScale - 0.12;
          float rightY = readWaveformRight(horizontal) * channelScale + 0.12;
          float audioBin = readSpectrum(horizontal);
          float leftDistance = abs(p.y - leftY);
          float rightDistance = abs(p.y - rightY);
          float lineWidth = 0.0028 + bass * 0.0045;
          float leftGlow = exp(-leftDistance * (38.0 - treble * 8.0));
          float rightGlow = exp(-rightDistance * (38.0 - treble * 8.0));
          fieldA = line(p.y - leftY, lineWidth) * (0.9 + bass * 0.35) +
            leftGlow * (0.09 + treble * 0.035);
          fieldB = line(p.y - rightY, lineWidth * 0.82) *
            (0.76 + mid * 0.28) + rightGlow * (0.06 + treble * 0.03);
          fieldC = line(
            p.y - (leftY + rightY) * 0.5 - audioBin * (0.08 + treble * 0.11),
            0.0018 + treble * 0.002
          ) * (0.28 + treble * 0.38);
          spectrumLine = line(
            p.y - leftY - audioBin * (0.035 + bass * 0.05),
            0.002 + pulse * 0.003
          );
        } else if (uStyle < 10.5) {
          vec2 warped = p * (1.7 + energy * 0.35);
          float plasmaField = 0.0;
          for (int iteration = 0; iteration < 5; iteration++) {
            float radiusSquared = max(dot(warped, warped), 0.16);
            warped = abs(warped) / radiusSquared -
              vec2(0.57 + 0.08 * sin(time * 0.12 + phaseA), 0.69);
            float rotation = 0.22 + variationB * 0.18 + mid * 0.12;
            mat2 turn = mat2(
              cos(rotation), -sin(rotation),
              sin(rotation), cos(rotation)
            );
            warped = turn * warped + vec2(
              0.03 * sin(time * 0.16 + phaseB),
              0.025 * cos(time * 0.13 + phaseA)
            );
            plasmaField += sin(warped.x * 1.7 + warped.y * 1.1 + time * 0.2) /
              (1.0 + float(iteration) * 0.8);
          }
          float contour = sin(plasmaField * 2.8 + time * 0.18);
          fieldA = line(contour, 0.045 + energy * 0.018);
          fieldB = line(sin(plasmaField * 1.45 - time * 0.14), 0.05) * 0.72;
          fieldC = line(
            sin(plasmaField * 0.72 + angle * 2.0 + phaseB),
            0.035 + pulse * 0.012
          ) * 0.7;
          spectrumLine = line(
            contour - (angularAudio - 0.35) * (0.28 + bass * 0.25),
            0.035 + bass * 0.009
          );
        } else if (uStyle < 11.5) {
          float displayRows = 68.0 + floor(variationB * 13.0);
          vec2 displayGrid = vec2(floor(displayRows * uAspect), displayRows);
          vec2 displayCell = floor(vUv * displayGrid);
          vec2 displayUv = (displayCell + 0.5) / displayGrid;
          vec2 displayPoint = (displayUv - 0.5) * vec2(uAspect, 1.0);
          float displaySpectrum = readSpectrum(displayUv.x);
          float displayWave = readWaveform(displayUv.x);
          float worldScroll = time * (2.8 + energy * 1.2);
          float worldX = displayCell.x + worldScroll;
          float worldColumn = floor(worldX);
          float groundRow = floor(displayRows * 0.22);

          float ground = step(displayCell.y, groundRow);
          float groundSurface = 1.0 - step(
            0.5,
            abs(displayCell.y - groundRow)
          );
          float tileRow = floor(displayCell.y / 4.0);
          float tileColumn = mod(worldColumn + mod(tileRow, 2.0) * 4.0, 8.0);
          float tileEdge = max(
            step(7.0, tileColumn),
            step(3.0, mod(displayCell.y, 4.0))
          );
          float terrain = ground * (0.22 + groundSurface * 0.62);
          float tileLines = ground * tileEdge * 0.045;

          float hillPhase = fract((worldX + variationA * 13.0) / 48.0);
          float hillHeight = groundRow + 4.0 +
            floor((1.0 - abs(hillPhase * 2.0 - 1.0)) * 10.0);
          float hills = step(groundRow + 1.0, displayCell.y) *
            step(displayCell.y, hillHeight);
          float hillTexture = step(
            0.92,
            hash(vec2(floor(worldX / 4.0), floor(displayCell.y / 3.0)))
          );

          float cloudScroll = displayCell.x + time * 1.15;
          float cloudSection = floor(cloudScroll / 44.0);
          float cloudX = mod(cloudScroll, 44.0);
          float cloudY = floor(
            displayRows * (0.68 + hash(vec2(cloudSection, 41.0)) * 0.12)
          );
          float cloudWidth = 3.0 +
            floor(hash(vec2(cloudSection, 43.0)) * 4.0);
          float cloudBody = step(abs(cloudX - 22.0), cloudWidth) *
            step(abs(displayCell.y - cloudY), 1.0);
          float cloudPuff = step(abs(cloudX - 19.0), 2.0) *
            step(abs(displayCell.y - cloudY - 1.0), 1.0);
          float clouds = max(cloudBody, cloudPuff);

          float platformSection = floor(worldX / 28.0);
          float platformX = mod(worldX, 28.0);
          float platformY = groundRow + 5.0 +
            floor(hash(vec2(platformSection, 37.0)) * 7.0);
          float platformActive = step(
            0.62,
            hash(vec2(platformSection, 39.0))
          );
          float platform = platformActive *
            step(4.0, platformX) * step(platformX, 20.0) *
            step(abs(displayCell.y - platformY), 0.5);

          float obstacleSection = floor(worldX / 32.0);
          float obstacleX = mod(worldX, 32.0);
          float obstacleHeight = 3.0 +
            floor(hash(vec2(obstacleSection, 53.0)) * 5.0);
          float obstacleActive = step(
            0.46,
            hash(vec2(obstacleSection, 59.0))
          );
          float obstacle = obstacleActive *
            step(abs(obstacleX - 22.0), 1.0) *
            step(groundRow + 1.0, displayCell.y) *
            step(displayCell.y, groundRow + obstacleHeight);

          float tokenSection = floor(worldX / 40.0);
          float tokenX = mod(worldX, 40.0);
          float tokenY = groundRow + 5.0 +
            floor(hash(vec2(tokenSection, 67.0)) * 8.0);
          float token = max(
            step(abs(tokenX - 32.0), 1.0) *
              step(abs(displayCell.y - tokenY), 0.5),
            step(abs(tokenX - 32.0), 0.5) *
              step(abs(displayCell.y - tokenY), 1.0)
          );

          float jumpHeight = floor(clamp(pulse * 5.0 + bass * 1.5, 0.0, 7.0));
          float heroX = floor(displayGrid.x * (0.38 + variationA * 0.035));
          float runFrame = mod(floor(time * 7.0 + phaseA), 2.0);
          vec2 heroCell = vec2(
            displayCell.x - heroX,
            displayCell.y - groundRow - jumpHeight
          );
          float heroXLocal = abs(heroCell.x);
          float heroYLocal = heroCell.y;
          float headWidth = 4.0 + floor(variationA * 1.5);
          float head = step(heroXLocal, headWidth) *
            step(6.0, heroYLocal) * step(heroYLocal, 11.0);
          float cap = step(heroXLocal, headWidth - 1.0) *
            step(12.0, heroYLocal) * step(heroYLocal, 13.0);
          float torso = step(heroXLocal, 3.0) *
            step(2.0, heroYLocal) * step(heroYLocal, 5.0);
          float arms = step(abs(heroXLocal - 4.0), 0.5) *
            step(3.0, heroYLocal) * step(heroYLocal, 4.0);
          float leftLegX = -2.0 - runFrame;
          float rightLegX = 2.0 + (1.0 - runFrame);
          float legs = max(
            step(abs(heroCell.x - leftLegX), 0.5),
            step(abs(heroCell.x - rightLegX), 0.5)
          ) * step(abs(heroYLocal - 0.5), 0.5);
          float eyes = max(
            step(abs(heroCell.x - 2.0), 0.5),
            step(abs(heroCell.x + 2.0), 0.5)
          ) * step(abs(heroYLocal - 9.0), 0.5);
          float mouth = step(heroXLocal, 1.0) *
            step(abs(heroYLocal - (7.0 + floor(pulse * 1.5))), 0.5);
          float character = max(max(head, cap), max(torso, max(arms, legs))) *
            (1.0 - max(eyes, mouth));

          float windY = floor(
            displayRows * 0.58 + displayWave * (2.0 + treble * 4.0)
          );
          float windTrace = line(displayCell.y - windY, 0.55) * 0.09;
          float headerMeter = step(0.91, displayUv.y) *
            step(displayUv.y, 0.91 + displaySpectrum * 0.05);
          float recordIndicator = step(0.91, displayUv.x) *
            step(displayUv.x, 0.945) * step(0.94, displayUv.y) *
            step(displayUv.y, 0.96);

          fieldA = max(
            max(terrain + tileLines, character * (0.88 + bass * 0.35)),
            max(platform * 0.62, obstacle * 0.72)
          );
          fieldA = max(fieldA, headerMeter * 0.32);
          fieldB = max(
            clouds * 0.72,
            hills * 0.5 + hillTexture * hills * 0.18
          );
          fieldB = max(fieldB, windTrace * (0.7 + mid * 0.4));
          fieldC = max(
            token * (0.6 + treble * 0.5 + pulse * 0.3),
            recordIndicator * (0.62 + pulse * 0.25)
          );
          spectrumLine = windTrace * 0.18;
        } else if (uStyle < 12.5) {
          float curveDistance = 10.0;
          float curvePosition = 0.0;
          vec2 previousPoint = vec2(0.0);
          for (int pointIndex = 0; pointIndex <= 48; pointIndex++) {
            float position = float(pointIndex) / 48.0;
            vec2 curvePoint = vec2(
              readWaveformLeft(position),
              readWaveformRight(position)
            ) * (0.48 + bass * 0.22);
            curvePoint.x *= min(uAspect, 1.8);
            if (pointIndex > 0) {
              float distanceToCurve = segmentDistance(p, previousPoint, curvePoint);
              if (distanceToCurve < curveDistance) {
                curveDistance = distanceToCurve;
                curvePosition = position;
              }
            }
            previousPoint = curvePoint;
          }
          float curveGlow = exp(-curveDistance * (28.0 - treble * 5.0));
          float curveCore = line(curveDistance, 0.003 + bass * 0.004);
          fieldA = curveCore * (0.82 + bass * 0.35 + pulse * 0.18) +
            curveGlow * (0.08 + treble * 0.04);
          fieldB = curveGlow * (0.08 + mid * 0.08);
          fieldC = line(
            radius - 0.035 - pulse * 0.018 - bass * 0.02,
            0.002 + treble * 0.002
          ) * (0.2 + pulse * 0.35);
          spectrumLine = curveCore *
            (0.24 + readSpectrum(curvePosition) * (0.56 + treble * 0.2));
        } else if (uStyle < 13.5) {
          float symmetry = 4.0 + floor(variationA * 5.0);
          float mirroredAngle = abs(
            mod(angle + phaseA / symmetry, TAU / symmetry) - PI / symmetry
          );
          float harmonic = sin(
            mirroredAngle * symmetry * (2.0 + floor(variationB * 3.0)) +
            phaseB + time * 0.12
          );
          float contour = 0.25 + harmonic * (0.12 + energy * 0.1) +
            readWaveform(fract(mirroredAngle * symmetry / TAU)) *
              (0.07 + bass * 0.11);
          float innerContour = 0.13 + 0.035 *
            sin(mirroredAngle * symmetry * 3.0 - time * 0.16 + phaseA);
          fieldA = line(radius - contour, 0.005 + energy * 0.004);
          fieldB = line(radius - innerContour, 0.0035 + mid * 0.003);
          fieldC = line(
            sin(mirroredAngle * symmetry * 4.0 + radius * 9.0 + phaseB),
            0.028 + treble * 0.01
          ) * 0.38;
          spectrumLine = line(
            radius - contour - readSpectrum(fract(mirroredAngle * symmetry / TAU)) *
              (0.035 + pulse * 0.035),
            0.0035 + pulse * 0.003
          );
        } else if (uStyle < 14.5) {
          float angularWave = readWaveform(fract((angle + PI) / TAU));
          float orbit = radius - 0.18 -
            0.06 * sin(angle * (3.0 + floor(variationA * 4.0)) + phaseA + time * 0.18) -
            angularWave * (0.07 + bass * 0.12);
          fieldA = line(orbit, 0.007 + energy * 0.006);
          fieldB = line(
            radius - 0.36 - 0.04 * sin(angle * 5.0 + phaseB - time * 0.12),
            0.004 + mid * 0.003
          ) * 0.7;
          fieldC = exp(-radius * 7.0) * (0.12 + pulse * 0.2);
          spectrumLine = line(
            orbit - readSpectrum(fract((angle + PI) / TAU)) * 0.08,
            0.003 + treble * 0.003
          );
        } else {
          float angularPosition = fract((angle + PI) / TAU);
          float radialSpectrum = readSpectrum(angularPosition);
          float petalCount = 8.0 + floor(variationA * 9.0);
          float petalPulse = sin(angle * petalCount + phaseA + time * 0.08);
          float centerRadius = 0.09 + bass * 0.045 + pulse * 0.035;
          float petalRadius = centerRadius + radialSpectrum *
            (0.44 + bass * 0.16) + petalPulse * (0.008 + treble * 0.012);
          float innerRadius = centerRadius + radialSpectrum *
            (0.3 + bass * 0.1) - 0.018;
          fieldA = line(radius - petalRadius, 0.003 + bass * 0.0045);
          fieldB = line(radius - innerRadius, 0.002 + treble * 0.0025) *
            (0.42 + treble * 0.34);
          fieldC = exp(-radius * (12.0 - bass * 2.0)) *
            (0.12 + uOverall * 0.18 + pulse * 0.38);
          spectrumLine = line(
            radius - petalRadius - radialSpectrum * (0.018 + treble * 0.025),
            0.0018 + treble * 0.002
          ) * (0.32 + treble * 0.52);
        }

        float coreGlow = exp(-radius * (3.8 - bass * 0.6));
        float vignette = 1.0 - smoothstep(0.78, 1.42, radius);
        vec3 background = vec3(0.003, 0.006, 0.018);
        if (uStyle > 7.5 && uStyle < 8.5) {
          background = vec3(0.008, 0.016, 0.012);
        } else if (uStyle > 8.5 && uStyle < 9.5) {
          background = vec3(0.005, 0.009, 0.018);
        } else if (uStyle > 9.5) {
          background = vec3(0.012, 0.003, 0.025);
          if (uStyle > 10.5 && uStyle < 11.5) {
            background = vec3(0.004, 0.005, 0.007);
          } else if (uStyle > 11.5) {
            background = vec3(0.002, 0.003, 0.012);
          }
        }
        vec3 color = background;
        if (uStyle > 10.5 && uStyle < 11.5) {
          color += vec3(0.76, 0.78, 0.81) * fieldA *
            (1.1 + bass * 0.35 + pulse * 0.2);
          color += vec3(0.6, 0.62, 0.65) * fieldB * (1.05 + mid * 0.35);
          color += vec3(0.92, 0.035, 0.025) * fieldC *
            (0.88 + treble * 0.35 + pulse * 0.25);
          color += vec3(0.62) * spectrumLine * (0.9 + bass * 0.35);
        } else {
          color += uColorA * fieldA * (1.25 + bass * 0.65 + pulse * 0.5);
          color += uColorB * fieldB * (0.95 + uMid * 0.7 + radialAudio * 0.4);
          color += uColorC * fieldC * (0.9 + treble * 0.7 + pulse * 0.35);
          color += mix(uColorA, uColorB, angularAudio) * spectrumLine *
            (1.0 + bass * 0.8);
          if (
            uStyle < 7.5 ||
            (uStyle > 9.5 && uStyle < 10.5)
          ) {
            color += uColorC * coreGlow *
              (0.18 + bass * 0.42 + pulse * 0.3 + uOverall * 0.3);
          }
        }

        if (uStyle < 0.5) {
          float orbRadius = 0.22 + bass * 0.08 + pulse * 0.055 + uOverall * 0.06;
          float sphereDepth = sqrt(max(orbRadius * orbRadius - radius * radius, 0.0));
          float sphereMask = 1.0 - smoothstep(
            orbRadius - 0.004,
            orbRadius + 0.004,
            radius
          );
          vec3 normal = normalize(vec3(p, max(sphereDepth, 0.001)));
          vec3 lightDirection = normalize(vec3(-0.45, 0.62, 0.78));
          float diffuse = 0.22 + 0.78 * max(dot(normal, lightDirection), 0.0);
          float specular = pow(
            max(dot(reflect(-lightDirection, normal), vec3(0.0, 0.0, 1.0)), 0.0),
            24.0
          );
          float fresnel = pow(1.0 - max(normal.z, 0.0), 2.5);
          vec3 orbColor = mix(uColorA, uColorB, 0.5 + normal.y * 0.5) * diffuse;
          orbColor += uColorC * fresnel * (0.75 + energy * 0.65);
          orbColor += vec3(1.0, 0.93, 0.84) * specular * (0.65 + pulse * 0.8);
          color = mix(color, orbColor, sphereMask * 0.96);
        }

        if (uStyle > 5.5 && uStyle < 6.5) {
          vec3 rayOrigin = vec3(0.0, 0.0, 2.4);
          vec3 rayDirection = normalize(vec3(p.x * 0.72, p.y, -1.65));
          vec3 cloudColor = vec3(0.0);
          float transmittance = 1.0;
          for (int step = 0; step < 14; step++) {
            float distanceAlongRay = 2.2 + float(step) * 0.21;
            vec3 cloudPoint = rayOrigin + rayDirection * distanceAlongRay -
              vec3(0.0, 0.0, -0.65);
            float distanceToCenter = length(cloudPoint);
            float envelope = 1.0 - smoothstep(
              0.72 + energy * 0.08,
              1.22 + energy * 0.08,
              distanceToCenter
            );
            float cavity = smoothstep(0.12, 0.62, distanceToCenter);
            float turbulence = 0.5 + 0.5 *
              sin(cloudPoint.x * 5.2 + time * 0.6 + phaseA) *
              cos(cloudPoint.y * 5.8 - time * 0.45 + phaseB) *
              sin(cloudPoint.z * 4.8 + time * 0.35);
            float density = envelope * cavity * (0.24 + turbulence * 0.76) *
              (0.035 + energy * 0.065);
            vec3 normal = cloudPoint / max(distanceToCenter, 0.001);
            float lighting = 0.38 + 0.62 * max(
              dot(normal, normalize(vec3(-0.4, 0.7, 0.6))),
              0.0
            );
            float rim = pow(1.0 - abs(dot(normal, rayDirection)), 2.0);
            vec3 cloudTint = mix(uColorA, uColorB, turbulence) * lighting;
            cloudTint += uColorC * rim * (0.2 + energy * 0.35);
            cloudColor += cloudTint * density * transmittance * 2.4;
            transmittance *= 1.0 - density * 0.8;
          }
          color = color * (0.45 + transmittance * 0.55) + cloudColor;
          float sphereRadius = 0.38 + energy * 0.13;
          float sphereDepth = sqrt(max(sphereRadius * sphereRadius - radius * radius, 0.0));
          float sphereMask = 1.0 - smoothstep(
            sphereRadius - 0.005,
            sphereRadius + 0.005,
            radius
          );
          vec3 normal = normalize(vec3(p, max(sphereDepth, 0.001)));
          vec3 lightDirection = normalize(vec3(-0.45, 0.62, 0.78));
          float diffuse = 0.12 + 0.88 * max(dot(normal, lightDirection), 0.0);
          float surfaceBands = sin(
            normal.y * 15.0 + phaseA + time * 0.45 +
            sin(normal.x * 11.0 + phaseB) * (1.0 + energy * 1.5) +
            sin(normal.z * 9.0 + phaseB) * 0.7
          );
          float surfacePattern = smoothstep(-0.2, 0.55, surfaceBands);
          float fresnel = pow(1.0 - max(normal.z, 0.0), 2.2);
          vec3 surfaceColor = mix(uColorA * 0.18, uColorB * 1.25, surfacePattern);
          surfaceColor *= diffuse;
          surfaceColor += uColorC * fresnel * (0.55 + energy * 0.6);
          surfaceColor += cloudColor * 0.08;
          color = mix(color, surfaceColor, sphereMask * 0.92);
        }

        if (uStyle < 10.5 || uStyle > 11.5) {
          float markerAngle = uPitch * TAU - PI;
          vec2 markerPosition = vec2(cos(markerAngle), sin(markerAngle)) * 0.4;
          float markerDistance = length(p - markerPosition);
          float markerHalo = exp(-markerDistance * 28.0) * uPitchConfidence;
          float markerCore =
            (1.0 - smoothstep(0.009, 0.022, markerDistance)) * uPitchConfidence;
          color += uColorC * markerHalo * (0.28 + treble * 0.45 + pulse * 0.35);
          color += vec3(0.82, 0.98, 1.0) * markerCore;
        }

        if (
          uStyle < 7.5 ||
          (uStyle > 9.5 && uStyle < 10.5)
        ) {
          vec2 starCell = floor(vUv * vec2(92.0, 64.0));
          vec2 starLocal = fract(vUv * vec2(92.0, 64.0)) - 0.5;
          float starValue = hash(starCell);
          float starPhase = hash(starCell + 17.0) * TAU;
          float stars = (1.0 - smoothstep(0.008, 0.035, length(starLocal))) *
            smoothstep(0.992, 1.0, starValue);
          color += uColorC * stars * (1.0 + 0.3 * sin(uTime * 0.35 + starPhase));
          float haze = 0.5 + 0.5 * sin(p.x * 2.4 + sin(p.y * 3.2 + time * 0.2));
          color += mix(uColorA, uColorB, haze) * (0.035 + radialAudio * 0.06);
        }
        if (uStyle > 7.5 && uStyle < 8.5) {
          float scanline = mod(floor(vUv.y * 90.0), 2.0);
          color *= 0.82 + scanline * 0.18;
          color = floor(color * 7.0) / 7.0;
        } else if (uStyle > 8.5 && uStyle < 9.5) {
          float gridX = 1.0 - smoothstep(
            0.001,
            0.004,
            abs(fract(vUv.x * 16.0) - 0.5) / 16.0
          );
          float gridY = 1.0 - smoothstep(
            0.001,
            0.004,
            abs(fract(vUv.y * 10.0) - 0.5) / 10.0
          );
          color += uColorC * (gridX + gridY) * 0.035;
        } else if (uStyle > 10.5 && uStyle < 11.5) {
          float scanline = mod(floor(vUv.y * 72.0), 2.0);
          color *= 0.84 + scanline * 0.16;
          color = floor(color * 5.0) / 5.0;
        }
        if (uStyle > 10.5 && uStyle < 11.5) {
          float redAccent = max(color.r - max(color.g, color.b), 0.0);
          float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
          color = vec3(luminance * 0.96);
          color.r += redAccent * 1.35;
        }
        color = color / (vec3(1.0) + max(color, vec3(0.0)));

        vec2 feedbackPoint = vUv - 0.5;
        float feedbackAngle = uTime * 0.0015 + pulse * 0.0015;
        mat2 feedbackRotation = mat2(
          cos(feedbackAngle), -sin(feedbackAngle),
          sin(feedbackAngle), cos(feedbackAngle)
        );
        vec2 feedbackUv = feedbackRotation * feedbackPoint *
          (1.001 + bass * 0.0015) + 0.5;
        vec3 feedbackColor = texture2D(uPreviousFrame, feedbackUv).rgb;
        if (
          (uStyle > 8.5 && uStyle < 9.5) ||
          (uStyle > 11.5 && uStyle < 12.5) ||
          uStyle > 14.5
        ) {
          color = max(color, feedbackColor * (0.82 + bass * 0.025));
        } else if (uStyle > 12.5) {
          color = max(color, feedbackColor * (0.72 - pulse * 0.08));
        } else if (uStyle < 10.5) {
          color = max(color, feedbackColor * (0.9 - pulse * 0.04));
        }
        float vignetteStrength = 0.44;
        if (
          (uStyle > 8.5 && uStyle < 9.5) ||
          (uStyle > 11.5 && uStyle < 12.5) ||
          uStyle > 14.5
        ) {
          vignetteStrength = 0.22;
        }
        color *= 1.0 - (1.0 - vignette) * vignetteStrength;
        color = max(color, vec3(0.0015, 0.002, 0.008));
        gl_FragColor = vec4(color, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
    toneMapped: false
  });
  const fullscreen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  fullscreen.frustumCulled = false;
  fullscreenScene.add(fullscreen);

  const smoothedAudio = { overall: 0, low: 0, mid: 0, high: 0, beat: 0 };
  const smoothedSpectrum = new Float32Array(48);
  const smoothedWaveform = new Float32Array(64);
  const smoothedWaveformLeft = new Float32Array(64);
  const smoothedWaveformRight = new Float32Array(64);
  const ribbonSegments = 192;
  const ribbonSides = 6;

  function createRibbon(baseRadius) {
    const vertexCount = (ribbonSegments + 1) * (ribbonSides + 1);
    const positions = new Float32Array(vertexCount * 3);
    const indices = [];
    for (let segment = 0; segment < ribbonSegments; segment += 1) {
      for (let side = 0; side < ribbonSides; side += 1) {
        const first = segment * (ribbonSides + 1) + side;
        const next = first + ribbonSides + 1;
        indices.push(first, next, first + 1, next, next + 1, first + 1);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    volumeScene.add(mesh);

    return {
      baseRadius,
      geometry,
      material,
      positions,
      centers: Array.from(
        { length: ribbonSegments + 1 },
        () => new THREE.Vector3()
      ),
      tangent: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      binormal: new THREE.Vector3(),
      axis: new THREE.Vector3(),
      colorIndex: 0,
      frequencyX: 2,
      frequencyY: 3,
      phase: 0,
      depthPhase: 0
    };
  }

  const audioRibbons = [
    createRibbon(0.008),
    createRibbon(0.014),
    createRibbon(0.01)
  ];
  audioRibbons.forEach((ribbon, index) => {
    ribbon.colorIndex = index;
  });
  let ribbonClock = 0;
  let ribbonRotation = 0;

  function sampleAudioBuffer(buffer, position) {
    const wrapped = ((position % 1) + 1) % 1;
    const scaled = wrapped * buffer.length;
    const first = Math.floor(scaled) % buffer.length;
    const second = (first + 1) % buffer.length;
    return THREE.MathUtils.lerp(buffer[first], buffer[second], scaled - first);
  }

  function updateAudioRibbons() {
    const audio = [
      smoothedAudio.overall,
      smoothedAudio.low,
      smoothedAudio.mid,
      smoothedAudio.high,
      smoothedAudio.beat
    ];
    const colors = [uniforms.uColorA.value, uniforms.uColorB.value, uniforms.uColorC.value];
    for (const ribbon of audioRibbons) {
      const { centers, frequencyX, frequencyY, phase, depthPhase } = ribbon;
      const positions = ribbon.positions;
      const sampledWave = (position) => sampleAudioBuffer(smoothedWaveform, position);
      for (let index = 0; index <= ribbonSegments; index += 1) {
        const position = index / ribbonSegments;
        const phasePosition = position * Math.PI * 2;
        const waveform = sampledWave(position + ribbon.colorIndex * 0.11);
        const delayedWaveform = sampledWave(position + 0.27 + ribbon.colorIndex * 0.07);
        const spectrum = smoothedSpectrum[
          Math.min(47, Math.floor(position * smoothedSpectrum.length))
        ];
        const radius =
          0.66 + waveform * (0.11 + audio[1] * 0.15) +
          spectrum * (0.08 + audio[2] * 0.12) + audio[4] * 0.035;
        centers[index].set(
          Math.cos(phasePosition * frequencyX + phase + ribbonClock * 0.14) *
            radius * 1.18,
          Math.sin(phasePosition * frequencyY + phase + ribbonClock * 0.11) *
            radius * 0.66,
          Math.sin(
            phasePosition * (frequencyX + frequencyY) * 0.5 +
              depthPhase + ribbonClock * 0.13
          ) * (0.2 + audio[0] * 0.18) +
            delayedWaveform * (0.14 + audio[3] * 0.14)
        );
      }

      const radius =
        ribbon.baseRadius * (0.75 + audio[0] * 0.55 + audio[4] * 0.35);
      for (let index = 0; index <= ribbonSegments; index += 1) {
        const previous = centers[(index + ribbonSegments - 1) % ribbonSegments];
        const next = centers[(index + 1) % ribbonSegments];
        const center = centers[index];
        ribbon.tangent.subVectors(next, previous).normalize();
        ribbon.axis.set(
          Math.abs(ribbon.tangent.x) < 0.8 ? 1 : 0,
          Math.abs(ribbon.tangent.x) < 0.8 ? 0 : 1,
          0
        );
        ribbon.normal.crossVectors(ribbon.tangent, ribbon.axis).normalize();
        ribbon.binormal.crossVectors(ribbon.tangent, ribbon.normal).normalize();

        for (let side = 0; side <= ribbonSides; side += 1) {
          const angle = (side / ribbonSides) * Math.PI * 2;
          const offsetX =
            (ribbon.normal.x * Math.cos(angle) +
              ribbon.binormal.x * Math.sin(angle)) * radius;
          const offsetY =
            (ribbon.normal.y * Math.cos(angle) +
              ribbon.binormal.y * Math.sin(angle)) * radius;
          const offsetZ =
            (ribbon.normal.z * Math.cos(angle) +
              ribbon.binormal.z * Math.sin(angle)) * radius;
          const vertex = (index * (ribbonSides + 1) + side) * 3;
          positions[vertex] = center.x + offsetX;
          positions[vertex + 1] = center.y + offsetY;
          positions[vertex + 2] = center.z + offsetZ;
        }
      }

      ribbon.geometry.attributes.position.needsUpdate = true;
      ribbon.material.color.copy(colors[ribbon.colorIndex]);
      ribbon.material.opacity = 0.42 + audio[0] * 0.28 + audio[4] * 0.16;
      ribbon.geometry.computeBoundingSphere();
    }

    volumeScene.rotation.set(
      Math.sin(ribbonClock * 0.11) * 0.2,
      ribbonRotation,
      Math.sin(ribbonClock * 0.08) * 0.12
    );
    volumeScene.scale.setScalar(1 + audio[1] * 0.12 + audio[4] * 0.06);
  }

  let audioMetrics = window.audioMetrics || {};
  let visualVolume = 1;
  let activeSeed = 0;
  let activeWorld = "";
  let smoothedPitch = 0.5;
  let pitchConfidence = 0;
  let sharedClockOffset;
  let elapsed = 0;
  let lastFrameTime = performance.now();

  function createSeededRandom(seed) {
    let state = seed >>> 0 || 1;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 0x100000000;
    };
  }

  function setPreset(seed, world) {
    const random = createSeededRandom(seed);
    const presetIndex = styleMap.has(world) ? styleMap.get(world) : 0;
    const baseHues = [
      0.55, 0.48, 0.88, 0.61, 0.36, 0.52, 0.74, 0.93, 0.14, 0.34, 0.79, 0.02,
      0.56, 0.84, 0.08, 0.52
    ];
    const hue = (baseHues[presetIndex] + (random() - 0.5) * 0.09 + 1) % 1;
    const isPixelStyle = presetIndex === 8;
    const isPocketStyle = presetIndex === 11;
    const isAnalogStyle = [9, 12, 15].includes(presetIndex);
    const secondHue = isPixelStyle ? hue + 0.016 : hue + 0.12 + random() * 0.04;
    const thirdHue = isPixelStyle ? hue + 0.04 : hue + 0.28 + random() * 0.05;
    let colors = isPocketStyle
      ? [
          new THREE.Color().setHSL(0.6, 0, 0.68 + random() * 0.08),
          new THREE.Color().setHSL(0.6, 0, 0.96),
          new THREE.Color().setHSL(
            (0.985 + random() * 0.02) % 1,
            0.95,
            0.66 + random() * 0.08
          )
        ]
      : [
          new THREE.Color().setHSL(
            hue,
            isPixelStyle ? 0.62 : 0.86,
            0.72 + random() * 0.05
          ),
          new THREE.Color().setHSL(
            secondHue % 1,
            isPixelStyle ? 0.68 : 0.92,
            0.69
          ),
          new THREE.Color().setHSL(
            thirdHue % 1,
            isPixelStyle ? 0.74 : 0.94,
            0.76
          )
        ];
    if (isAnalogStyle) {
      const analogPalettes = [
        [0x67efff, 0x7780ff, 0xff70d1],
        [0xffc767, 0xff794d, 0xffefad],
        [0x72ffd3, 0xc3ff70, 0x82bfff]
      ];
      colors = analogPalettes[seed % analogPalettes.length].map(
        (color) => new THREE.Color(color)
      );
    }
    uniforms.uColorA.value.copy(colors[0]);
    uniforms.uColorB.value.copy(colors[1]);
    uniforms.uColorC.value.copy(colors[2]);
    const ribbonRandom = createSeededRandom((seed ^ 0x9e3779b9) >>> 0);
    for (const ribbon of audioRibbons) {
      ribbon.frequencyX = 2 + Math.floor(ribbonRandom() * 5);
      ribbon.frequencyY = 3 + Math.floor(ribbonRandom() * 6);
      ribbon.phase = ribbonRandom() * Math.PI * 2;
      ribbon.depthPhase = ribbonRandom() * Math.PI * 2;
    }
    ribbonRotation = ribbonRandom() * Math.PI * 2;
    volumeOverlay.visible = world === "ribbons";
    uniforms.uStyle.value = presetIndex;
    uniforms.uSeed.value = random() * 1000;
    outputUniforms.uAnalog.value = isAnalogStyle ? 1 : 0;
    activeSeed = seed;
    activeWorld = worldNames[world] ? world : "orbit";
    if (sceneStatus) {
      sceneStatus.textContent = primary
        ? `${worldNames[activeWorld]} · Подключите OP-XY по аудио.`
        : "Генерация синхронизирована с основным экраном.";
    }
  }

  function applySceneState(state) {
    if (!state || typeof state !== "object") {
      return;
    }
    if (
      Number.isInteger(state.seed) &&
      (state.seed !== activeSeed || state.world !== activeWorld)
    ) {
      setPreset(state.seed, state.world);
    }
    if (Number.isFinite(state.volume)) {
      visualVolume = THREE.MathUtils.clamp(state.volume, 0, 1);
    }
  }

  window.addEventListener("visualizer-state", (event) => {
    applySceneState(event.detail);
  });
  window.addEventListener("audio-metrics", (event) => {
    audioMetrics = event.detail || {};
  });
  window.visualOpXY?.onClock(({ timestamp }) => {
    if (sharedClockOffset === undefined && Number.isFinite(timestamp)) {
      sharedClockOffset = timestamp - performance.now();
    }
  });

  const initialSeed = Number.parseInt(params.get("seed") || "1", 10) >>> 0;
  setPreset(initialSeed || 1, params.get("world") || "orbit");

  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    uniforms.uAspect.value = window.innerWidth / Math.max(1, window.innerHeight);
    resizeTargets();
  }
  window.addEventListener("resize", resize);

  function animate(timestamp) {
    const delta = Math.min(Math.max((timestamp - lastFrameTime) / 1000, 0), 0.05);
    lastFrameTime = timestamp;
    elapsed += delta;
    uniforms.uTime.value =
      sharedClockOffset === undefined
        ? elapsed
        : (performance.now() + sharedClockOffset) / 1000;

    for (const key of ["overall", "low", "mid", "high", "beat"]) {
      const target = THREE.MathUtils.clamp(audioMetrics[key] || 0, 0, 1) * visualVolume;
      const rate =
        key === "beat"
          ? target > smoothedAudio[key]
            ? 9
            : 3.2
          : key === "overall"
            ? target > smoothedAudio[key]
              ? 8
              : 3.5
            : target > smoothedAudio[key]
              ? 5.5
              : 3;
      smoothedAudio[key] +=
        (target - smoothedAudio[key]) * (1 - Math.exp(-rate * delta));
    }

    const spectrum = Array.isArray(audioMetrics.spectrum)
      ? audioMetrics.spectrum
      : [];
    const waveform = Array.isArray(audioMetrics.waveform)
      ? audioMetrics.waveform
      : [];
    const waveformLeft = Array.isArray(audioMetrics.waveformLeft)
      ? audioMetrics.waveformLeft
      : waveform;
    const waveformRight = Array.isArray(audioMetrics.waveformRight)
      ? audioMetrics.waveformRight
      : waveform;
    const spectrumBlend = 1 - Math.exp(-9 * delta);
    const waveformBlend = 1 - Math.exp(-12 * delta);
    for (let index = 0; index < smoothedSpectrum.length; index += 1) {
      smoothedSpectrum[index] +=
        ((spectrum[index] || 0) - smoothedSpectrum[index]) * spectrumBlend;
    }
    for (let index = 0; index < smoothedWaveform.length; index += 1) {
      smoothedWaveform[index] +=
        ((waveform[index] || 0) - smoothedWaveform[index]) * waveformBlend;
      smoothedWaveformLeft[index] +=
        ((waveformLeft[index] || 0) - smoothedWaveformLeft[index]) *
        waveformBlend;
      smoothedWaveformRight[index] +=
        ((waveformRight[index] || 0) - smoothedWaveformRight[index]) *
        waveformBlend;
    }
    ribbonClock = uniforms.uTime.value;
    if (volumeOverlay.visible) {
      updateAudioRibbons();
    }

    const pitch = audioMetrics.pitch;
    const targetPitch =
      pitch && pitch.confidence >= 0.62
        ? THREE.MathUtils.clamp((pitch.midi - 36) / 48, 0, 1)
        : undefined;
    if (targetPitch !== undefined) {
      smoothedPitch +=
        (targetPitch - smoothedPitch) * (1 - Math.exp(-2.8 * delta));
      pitchConfidence += (1 - pitchConfidence) * (1 - Math.exp(-3.5 * delta));
    } else {
      pitchConfidence += (0 - pitchConfidence) * (1 - Math.exp(-1.5 * delta));
    }

    uniforms.uSpectrum.value.set(smoothedSpectrum);
    uniforms.uWaveform.value.set(smoothedWaveform);
    uniforms.uWaveformLeft.value.set(smoothedWaveformLeft);
    uniforms.uWaveformRight.value.set(smoothedWaveformRight);
    uniforms.uOverall.value = smoothedAudio.overall;
    uniforms.uLow.value = smoothedAudio.low;
    uniforms.uMid.value = smoothedAudio.mid;
    uniforms.uHigh.value = smoothedAudio.high;
    uniforms.uBeat.value = smoothedAudio.beat;
    uniforms.uPitch.value = smoothedPitch;
    uniforms.uPitchConfidence.value = pitchConfidence;

    const nextTargetIndex = 1 - previousTargetIndex;
    uniforms.uPreviousFrame.value = renderTargets[previousTargetIndex].texture;
    renderer.setRenderTarget(renderTargets[nextTargetIndex]);
    renderer.render(fullscreenScene, fullscreenCamera);
    if (volumeOverlay.visible) {
      renderer.setRenderTarget(volumeRenderTarget);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, true);
      renderer.render(volumeScene, volumeCamera);
      renderer.setClearColor(rendererClearColor, rendererClearAlpha);
    }
    renderer.setRenderTarget(null);
    outputUniforms.uTexture.value = renderTargets[nextTargetIndex].texture;
    outputUniforms.uTime.value = uniforms.uTime.value;
    outputUniforms.uLow.value = smoothedAudio.low;
    outputUniforms.uHigh.value = smoothedAudio.high;
    outputUniforms.uBeat.value = smoothedAudio.beat;
    renderer.render(outputScene, outputCamera);
    previousTargetIndex = nextTargetIndex;
    requestAnimationFrame(animate);
  }

  requestAnimationFrame(animate);
  window.visualOpXYModernEngine = true;
})();
