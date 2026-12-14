import { Mesh, PlaneGeometry, ShaderMaterial, Texture } from "three";

// Keep all optical cues on the same timeline, including the particle field.
const timelineEnd = 2.65;
const duration = 2.2;

// The registered photographs share these optical coordinates in top-left UV space.
// Keep the plate in display space so that the last frame matches the CSS image.
export function exposure() {
  const film = new Texture();
  const uniforms = {
    plate: { value: film },
    elapsed: { value: 0 },
    progress: { value: 0 },
    daylight: { value: 0 },
  };
  const shader = new ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
    varying vec2 coord;
    void main() {
      coord = vec2(uv.x,1.-uv.y);
      gl_Position = vec4(position.xy,0.,1.);
    }`,
    fragmentShader: `
    uniform sampler2D plate;
    uniform float elapsed, daylight, progress;
    varying vec2 coord;

    const vec2 entry = vec2(.464,.355);
    const vec2 facet = vec2(.535,.5);
    const vec2 outlet = vec2(.618,.529);
    const vec3 ice = vec3(.76,.88,1.);

    float bell(float x) { return exp(-x*x); }
    vec3 sampleAt(vec2 uv) { return texture2D(plate,vec2(uv.x,1.-uv.y)).rgb; }

    // Diffraction at polished edges. All falloff is in film space.
    float sparkle(vec2 d) {
      d.x *= 1.5;
      float bloom = exp(-32.*length(d));
      float spikes = bell(600.*d.y)*exp(-11.*abs(d.x)) +
                     bell(420.*d.x)*exp(-24.*abs(d.y)) +
                     .56*bell(450.*(d.x+d.y))*exp(-44.*abs(d.y));
      return .68*bloom + .74*spikes;
    }

    // A streak of reflected light following a finite bevel.
    float streak(vec2 p, vec2 start, vec2 end, float phase) {
      vec2 axis = end-start;
      float along = clamp(dot(p-start,axis)/dot(axis,axis),0.,1.);
      vec2 d = p-mix(start,end,along);
      float offset = length(d*vec2(1.5,1.));
      return (bell(offset*620.)+.3*bell(offset*90.))*bell((along-phase)*4.);
    }

    // Each wavelength travels on a fixed line from the exit face. The leading
    // filaments pass first, with a much softer column of scattered light behind.
    vec3 pathLight(vec2 d, float clock, float slope, float lag, vec3 tint) {
      float age = clock - lag - d.x*(.93 + .22*lag);
      float offset = d.y + slope*d.x;
      float width = .0024 + .018*d.x;
      float front = smoothstep(-.095,.055,age)*(1.-smoothstep(.07,.46,age));
      float fine = bell(offset/width);
      float mist = bell(offset/(.009+.105*d.x));
      return tint*(.78*fine+.59*mist)*front;
    }

    void main() {
      vec2 p = coord, a = p-entry, b = p-outlet;
      float t = elapsed;
      vec3 src = sampleAt(p);
      float gray = dot(src,vec3(.2126,.7152,.0722));
      vec3 wall = mix(vec3(.012,.014,.022),vec3(.847,.787,.718),daylight);
      vec3 base = mix(vec3(gray)*mix(ice,vec3(1.),.56),src,.12);
      base = mix(base*.59,base*.86+.108,daylight);

      // Reconstruct the unlit air on either side of the glass boundaries.
      float roof = .355+.135*a.x;
      float edge = .58+.296*(p.y-.373);
      float air = smoothstep(-.008,.008,p.x-max(.567,edge))*(1.-smoothstep(.59,.68,p.y));
      float shaft = (1.-smoothstep(.011,.115,abs(a.x)))*(1.-smoothstep(roof-.004,roof+.01,p.y));
      float floorLight = smoothstep(.747,.835,p.y)*smoothstep(.42,.67,p.x);
      // Preserve the daylight architecture in place. Neutral wall fill under
      // the dispersive light keeps its projection independent of the window.
      float windowLight = smoothstep(.625,.644,p.x)*(1.-smoothstep(.704,.722,p.x));
      vec3 ambient = wall + daylight*(windowLight*.08-.035);
      float daylightEdge = .535 + .087*smoothstep(.72,1.,p.x);
      float clearWall = smoothstep(daylightEdge+.024,daylightEdge+.085,p.y);
      ambient = mix(ambient,src,daylight*clearWall*smoothstep(.64,.72,p.x));
      base = mix(base,ambient,air);
      base = mix(base,wall,shaft);
      base = mix(base,mix(wall,vec3(.91,.855,.79),daylight),floorLight*.92);

      // The leading filament accelerates into the first surface.
      float head = entry.y*progress;
      float incident = max(smoothstep(.625,.68,t),1.-smoothstep(head-.052,head+.014,p.y));
      float internal = smoothstep(.59,.93,t-.78*a.x-.4*a.y);
      float excite = mix(internal,incident,shaft);
      float reflect = smoothstep(1.23,2.38,t-.34*b.x);
      excite = mix(excite,reflect,floorLight);
      vec3 color = mix(base,src,excite*(1.-air));
      float pulse = bell((p.y-head)*46.)*bell(a.x*455.);
      color += ice*(pulse+.38*sparkle(vec2(a.x,p.y-head)))*smoothstep(0.,.24,t)*(1.-smoothstep(.65,.76,t));

      // Follow the two internal paths, then catch the chamfer and the foot.
      float first = (t-.66)/.26, second = (t-.92)/.17;
      vec2 ray = mix(entry,facet,clamp(first,0.,1.));
      ray = mix(ray,outlet,clamp(second,0.,1.));
      float flash = sparkle(p-ray)*bell((t-.88)/.34);
      flash += sparkle(a)*bell((t-.67)/.13);
      flash += sparkle(b)*bell((t-1.11)/.22);
      flash += .67*streak(p,entry,facet,first-.12);
      flash += .78*streak(p,facet,outlet,second-.16);
      flash += .42*streak(p,entry,vec2(.58,.373),first*.74);
      flash += .53*streak(p,outlet,vec2(.689,.749),(t-1.08)*2.5);
      flash += .35*streak(p,vec2(.689,.749),vec2(.458,.79),(t-1.48)*2.45);
      color += ice*flash;

      // The texture is sampled only at its original UV. The pulse and the
      // slower illumination of the suspended dust share the same exit point.
      if (b.x > -.055 && p.y < .69) {
        float aperture = smoothstep(-.005,.009,b.x);
        float clock = t-1.08;
        float age = clock-.92*b.x;
        float axis = b.y+.637*b.x;
        float width = .0016+.006*b.x;
        float core = bell(axis/width)+.42*bell(axis/(4.*width))+.15*bell(axis/(15.*width));
        float hot = smoothstep(-.056,.065,age)*(1.-smoothstep(.065,.39,age));
        vec3 pulseLight = ice*core*hot;
        pulseLight += pathLight(b,clock,1.08,.162,vec3(1.,.092,.032));
        pulseLight += pathLight(b,clock,.936,.078,vec3(1.,.42,.042));
        pulseLight += pathLight(b,clock,.794,.121,vec3(1.,.86,.19));
        pulseLight += pathLight(b,clock,.626,.045,vec3(.18,1.,.42));
        pulseLight += pathLight(b,clock,.489,.092,vec3(.04,.77,1.));
        pulseLight += pathLight(b,clock,.325,.189,vec3(.092,.23,1.));
        pulseLight += pathLight(b,clock,.137,.138,vec3(.51,.095,1.));

        // Allow the fan to fill in behind the filaments along its full length.
        float lag = dot(src,vec3(.104,.025,.166));
        float scatter = smoothstep(-.06,.58,age-lag);
        float develop = smoothstep(.05,.87,age);
        float contrast = max(src.r,max(src.g,src.b))-min(src.r,min(src.g,src.b));
        float energy = smoothstep(.075,.48,contrast);
        float illumination = mix(develop,scatter,energy)*smoothstep(-.055,-.005,b.x);
        color += (src-base)*air*illumination;
        color += aperture*pulseLight*mix(1.,.67,daylight);
        color += src*air*energy*.17*bell((age-.39)*4.5);
      }
      color += src*floorLight*.34*bell((t-1.86-b.x)*4.);

      float settle = 1.-smoothstep(-.32,0.,t)+smoothstep(1.98,2.62,t);
      gl_FragColor = vec4(mix(color,src,settle),1.);
    }`,
  });
  const mesh = new Mesh(new PlaneGeometry(2, 2), shader);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {
    mesh,
    start(image: HTMLImageElement, light: boolean, replay: boolean) {
      film.image = image;
      film.needsUpdate = true;
      uniforms.daylight.value = Number(light);
      uniforms.progress.value = 0;
      uniforms.elapsed.value = replay ? -0.32 : 0;
      mesh.visible = true;
    },
    step(seconds: number, light: boolean) {
      uniforms.elapsed.value += seconds * (timelineEnd / duration);
      const t = uniforms.elapsed.value;
      if (t >= timelineEnd || light !== !!uniforms.daylight.value)
        mesh.visible = false;
      const travel = Math.max(0, Math.min((t - 0.05) / 0.61, 1));
      uniforms.progress.value = travel * (0.38 + 0.62 * travel);
      return mesh.visible ? uniforms.progress.value : 1;
    },
    dispose() {
      mesh.geometry.dispose();
      shader.dispose();
      film.dispose();
    },
  };
}
