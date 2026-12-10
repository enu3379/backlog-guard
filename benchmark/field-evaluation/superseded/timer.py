#!/usr/bin/env python3
"""Human Active Time stopwatch.

Usage: python3 timer.py F01 [--start]   (--start: 실행 즉시 시작)
Keys (type + Enter):
  s  start          w  AI 생성 대기 시작      r  재개(직접 작업 복귀)
  p  무관한 중단     d  완료(DoD 충족)        ?  현재 상태
Active  = 시작~완료 중 'active' 상태였던 시간
Elapsed = 시작~완료 벽시계 시간 - 무관한 중단 시간 (AI 대기 포함)
"""
import glob, json, os, sys, time
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))


def now():
    return time.time()


def iso(t):
    return datetime.fromtimestamp(t, timezone.utc).isoformat()


def main():
    if len(sys.argv) not in (2, 3) or (len(sys.argv) == 3 and sys.argv[2] != '--start'):
        sys.exit('usage: python3 timer.py F01 [--start]')
    tid = sys.argv[1]
    dirs = glob.glob(os.path.join(HERE, f'*-{tid}_*'))
    if len(dirs) != 1:
        sys.exit(f'trial folder for {tid} not found')
    out = os.path.join(dirs[0], 'timing.json')
    if os.path.exists(out):
        sys.exit(f'{out} already exists; refusing to overwrite')

    events, state, since = [], None, None
    totals = {'active': 0.0, 'waiting': 0.0, 'paused': 0.0}
    labels = {'active': '직접 작업', 'waiting': 'AI 대기', 'paused': '중단'}

    def switch(new):
        nonlocal state, since
        t = now()
        if state:
            totals[state] += t - since
        events.append({'at': iso(t), 'state': new})
        state, since = new, t

    print(f'[{tid}] 준비되면 s + Enter')
    if sys.argv[2:] == ['--start']:
        start = now()
        switch('active')
        print('시작됨(--start). 직접 작업 중. w=AI 대기, r=복귀, p=중단, d=완료')
    while True:
        cmd = input('> ').strip().lower()
        if state is None:
            if cmd == 's':
                start = now()
                switch('active')
                print('시작. 직접 작업 중')
            continue
        if cmd == 'w' and state != 'waiting':
            switch('waiting'); print('AI 대기')
        elif cmd == 'r' and state != 'active':
            switch('active'); print('직접 작업')
        elif cmd == 'p' and state != 'paused':
            switch('paused'); print('중단 (시간 제외)')
        elif cmd == '?':
            cur = dict(totals); cur[state] += now() - since
            print(f"현재 {labels[state]} | active {cur['active']:.0f}s, waiting {cur['waiting']:.0f}s, paused {cur['paused']:.0f}s")
        elif cmd == 'd':
            switch('done')
            break
        else:
            print('s/w/r/p/d/? 중 하나')

    end = now()
    turns = input('내가 AI(ChatGPT/에이전트)에 보낸 질문·지시 메시지 수: ').strip()
    deleg = input('다른 에이전트에 추가 조사를 위임한 횟수: ').strip()
    notes = input('메모 (규칙 위반, 중단 사유 등. 없으면 Enter): ').strip()
    result = {
        'trialId': tid,
        'folder': os.path.basename(dirs[0]),
        'startedAt': iso(start),
        'endedAt': iso(end),
        'humanActiveSeconds': round(totals['active'], 1),
        'aiWaitSeconds': round(totals['waiting'], 1),
        'pausedSeconds': round(totals['paused'], 1),
        'totalElapsedSeconds': round(end - start - totals['paused'], 1),
        'humanQuestionsToAi': int(turns) if turns.isdigit() else turns,
        'delegations': int(deleg) if deleg.isdigit() else deleg,
        'notes': notes,
        'events': events,
    }
    with open(out, 'w', encoding='utf-8') as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    print(f"저장: {out}\nactive {result['humanActiveSeconds']}s / elapsed {result['totalElapsedSeconds']}s")


main()
