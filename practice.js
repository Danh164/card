'use strict';

// The same stake rules drive the lobby preview, wallet check and next deal.
const Practice = ((cards) => {
  const supports = id => id === 'poker' || id === 'xidach';
  const validSeats = n => Number.isInteger(n) && n >= 2 && n <= 6;
  const minimum = (id, stake, n) => id === 'xidach' ? stake * (n - 1) : stake;
  function previousSeats(id, history) {
    const n = history.find(item => item.id === id)?.seats;
    return validSeats(n) ? n : 2;
  }
  function deal(id, stake, balance, n, previous) {
    if (!supports(id) || !validSeats(n) || balance < minimum(id, stake, n))
      throw new RangeError('Số ghế hoặc số xu vào bàn không hợp lệ.');
    // The last seat in the turn order is the banker. In practice seat 0 always banks.
    const rotate = previous?.id === id && previous.hands.length === n;
    const g = id === 'poker'
      ? new cards.Poker(stake, balance, rotate ? (previous.button + 1) % n : 0, undefined, n)
      : n === 2 ? new cards.XiDach(stake) : new cards.Duel(stake, 1, undefined, n);
    g.practice = n > 2;
    return g;
  }
  function canCoach(g) {
    return g?.turn === 0 && (g.id === 'xidach' ||
      (g.id === 'poker' && g.out.filter(out => !out).length === 2));
  }
  function drawRisk(g) {
    // The dealer knows the hands of settled players, never the remaining doors.
    const exposed = g.banker === 0
      ? g.hands.flatMap((hand, i) => g.settled[i] ? hand : [])
      : [g.hands[1][0]];
    return cards.drawRisk(g.hands[0], exposed);
  }
  function picker(id) {
    const selected = previousSeats(id, profile.history);
    const bank = id === 'xidach';
    const options = [2,3,4,5,6].map(n => {
      const title = bank ? (n-1)+' máy' : n+' người';
      return '<label><input type="radio" name="seats" value="'+n+'" aria-label="'+title+'" '+
        (selected===n?'checked':'')+'><span>'+ (bank ? n-1 : n) +'</span></label>';
    }).join('');
    return '<fieldset class="practice-count"><legend>'+ (bank?'Số máy':'Số người chơi') +
      '</legend><div class="practice-options">'+options+'</div>' +
      '<div class="practice-preview" aria-live="polite"></div></fieldset>';
  }
  function preview(form, id, n, stake) {
    const bank = id === 'xidach';
    const title = bank ? (n === 2 ? 'Đấu với nhà cái' : 'Bạn làm cái') : (n === 2 ? 'Đấu tay đôi' : 'Bàn '+n+' người');
    const description = bank ? (n === 2 ? 'Dằn từ 16 điểm' : 'Xét '+(n-1)+' cửa từ 15 điểm') :
      'Bạn và '+(n-1)+' máy · D đổi mỗi ván';
    const spots = Array.from({length:n}, (_, i) => {
      const a = 2*Math.PI*i/n;
      return '<span style="left:'+(50-48*Math.sin(a))+'%;top:'+(50+48*Math.cos(a))+'%">'+
        mascot((profile.avatar+i)%4)+(i===0?'<b>Bạn</b>':'')+'</span>';
    }).join('');
    form.querySelector('.practice-preview').innerHTML =
      '<div class="practice-mini" aria-hidden="true">'+spots+'</div><div><strong>'+title+'</strong><small>'+description+'</small></div>';
    const required = minimum(id,stake,n);
    const stakeInfo = bank ? money(stake)+' xu mỗi cửa · Cần '+money(required)+' xu' :
      'Cược nhỏ '+money(stake/2)+' · Cược lớn '+money(stake)+' xu';
    return stakeInfo + (profile.coins < required ? ' · Thiếu '+money(required-profile.coins)+' xu' :
      bank ? '' : '\nMỗi ghế có '+money(Math.min(profile.coins,20*stake))+' phỉnh');
  }
  return { supports, validSeats, previousSeats, minimum, deal, drawRisk, canCoach, picker, preview };
})(typeof module === 'undefined' ? Cards : require('./games'));
if (typeof module !== 'undefined') module.exports = Practice;
