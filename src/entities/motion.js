import { clamp, smoothstep } from '../core/util.js';

// The ankle sits inside the boot, 7.5 cm above its sole. Local +Z is forward.
export const thigh = .44, shin = .39, sole = .075;
const tau = 2 * Math.PI;

// One full cycle is two steps. Shorten the time on the ground at speed
// instead of stretching the legs to cover the flight phase.
export function cadence(speed, low) {
  return Math.min(14, (low ? 4.1 : 4.55) + speed * (low ? 1.55 : 1.28));
}
export function stride(p, phase, speed, low, forward, lateral) {
  const run = low ? 0 : smoothstep(2, 4.8, speed);
  const cycle = phase / tau, contact = (low ? .63 : .56) - run * .26;
  const reach = Math.min(low ? .28 : .415, speed * Math.PI * contact / cadence(speed, low));
  const amount = Math.min(1, speed / 1.2), beat = Math.cos(phase * 2);
  p.hy = low ? -.32 + .014 * beat * amount : -.047 - reach * reach * (.4 + .19 * beat) - run * .022;
  p.hx = Math.sin(phase) * (.034 - run * .02) * amount;
  p.hrz = -Math.sin(phase) * .042 * amount;
  p.hry = -Math.cos(phase) * (.105 + run * .065) * amount * forward;
  for (let i = 0; i < 2; i++) {
    const u = (cycle + i * .5) % 1, sign = i ? -1 : 1;
    const swing = clamp((u - contact) / (1 - contact), 0, 1);
    const lift = Math.sin(Math.PI * swing);
    // A planted boot moves backwards at ground speed. During swing it clears
    // the floor, then reaches out with the heel before taking weight.
    const z = reach * (u < contact ? 1 - 2 * u / contact : 2 * smoothstep(0, 1, swing) - 1);
    const roll = amount * (low ? .14 * lift : forward * (
      -.16 * (1 - smoothstep(0, .1, u)) + (.38 + .48 * run) *
      smoothstep(contact * .66, contact, u) * (1 - smoothstep(.12, .83, swing)) - .16 * smoothstep(.72, 1, swing)));
    const rise = lift * lift * (low ? .07 : .087 + run * .27) * amount + Math.max(.154 * Math.sin(roll), -.07 * Math.sin(roll));
    const y = .94 + p.hy - sole - rise + sign * .094 * p.hrz;
    const ahead = z * forward + sign * .094 * p.hry;
    const across = z * lateral - p.hx + sign * (.018 + lift * .025);
    const length = Math.hypot(y, ahead, across);
    const knee = Math.acos(clamp((length * length - thigh * thigh - shin * shin) / (2 * thigh * shin), -.99, .999));
    const hip = -Math.atan2(ahead, y) - Math.atan2(shin * Math.sin(knee), thigh + shin * Math.cos(knee));
    const out = Math.atan2(across, y) - p.hrz;
    if (i) { p.lrx = hip; p.lrz = out; p.knR = knee; p.footR = roll; }
    else { p.llx = hip; p.llz = out; p.knL = knee; p.footL = roll; }
  }
}

const impact = { atk1: .37, atk2: .37, twinL: .37, atk3: .39, thrust: .37, slam: .46, shove: .47, chop: .43 };
// Stretch the delivery across the hit frame. The original keys snap through
// the entire arc in the last few milliseconds, especially at low frame rates.
export function strikeTime(name, f, hit) {
  const end = impact[name];
  if (!end || !hit || hit >= .95 || hit < .16) return f;
  const start = end - .1, load = hit * .48;
  if (f <= load) return start * f / load;
  if (f < hit) {
    const u = (f - load) / (hit - load);
    return start + .1 * Math.pow(u, name === 'slam' ? .42 : .55);
  }
  return end + (1 - end) * (f - hit) / (1 - hit);
}

// Support the hips on both legs. The lead foot steps out as the weight
// transfers, the rear heel peels up. Leave the leaping slam airborne.
export function brace(p, side, weight, transfer, lunge) {
  const amount = lunge ? .37 : .275;
  const height = -.077 - transfer * (lunge ? .114 : .076);
  p.hy += (height - p.hy) * weight;
  p.by *= 1 - weight;
  for (let i = 0; i < 2; i++) {
    const sign = i ? -1 : 1, lead = side === sign;
    const roll = lead ? -.1 * Math.sin(Math.PI * transfer) : transfer * .36;
    const across = sign * .11 - p.hx;
    const ahead = (lead ? .15 + (amount - .15) * transfer : -.17 - transfer * .09) + sign * .094 * p.hry;
    const y = .94 + height - sole - Math.max(.154 * Math.sin(roll), -.07 * Math.sin(roll));
    const k = Math.acos(clamp((y*y + ahead*ahead + across*across - thigh*thigh - shin*shin) / (2*thigh*shin), -.99, .999));
    const hip = -Math.atan2(ahead, y) - Math.atan2(shin * Math.sin(k), thigh + shin * Math.cos(k));
    const x = i ? 'lrx' : 'llx', z = i ? 'lrz' : 'llz', knee = i ? 'knR' : 'knL', foot = i ? 'footR' : 'footL';
    p[x] += (hip - p[x]) * weight; p[z] += (Math.atan2(across, y) - p[z]) * weight;
    p[knee] += (k - p[knee]) * weight; p[foot] += (roll - p[foot]) * weight;
  }
}

// Tension changes the silhouette without scaling the bones that carry hands or weapons.
export function flex(j, action, guard, mail) {
  const f = action ? action.t / action.dur : 0;
  const load = action && impact[action.name] ? smoothstep(0, .2, f) * (1 - smoothstep(.5, .92, f)) * (action.heavy ? 1 : .74) : 0;
  for (const side of ['L', 'R']) {
    const bend = clamp(-j['el' + side].rotation.x / 1.65, 0, 1);
    const strain = Math.min(1, bend * .65 + load * .68 + (guard ? .26 : 0)) * (mail ? .48 : 1);
    const quad = Math.min(1, j['kn' + side].rotation.x * .55 + load * .55);
    j['arm' + side].scale.set(1 + .085 * strain, 1, 1 + .155 * strain);
    j['fore' + side].scale.set(1 + .052 * strain, 1, 1 + .071 * strain);
    j['quad' + side].scale.set(1 + .038 * quad, 1, 1 + .072 * quad);
  }
}
