# Makes a pretend home folder: python3 scanner-fixture.py <folder> <pid of a running Claude Code>
import json,sys,os
H,pid=sys.argv[1],int(sys.argv[2])
def w(p,*r):
    os.makedirs(os.path.dirname(H+p),exist_ok=True)
    with open(H+p,'w') as f: f.write('\n'.join(map(json.dumps,r))+'\n')
S='/.claude/projects/-x/sid1'
use=lambda i,n,**k:{'type':'assistant','message':{'stop_reason':'tool_use','content':[{'type':'tool_use','id':i,'name':n,'input':k}]}}
res=lambda i,text='',bad=False:{'type':'user','message':{'content':[{'type':'tool_result','tool_use_id':i,'content':text,'is_error':bad}]}}
end={'type':'assistant','message':{'stop_reason':'end_turn','content':[{'type':'text','text':'x'}]}}
w('/.claude/sessions/1.json',{'pid':pid,'sessionId':'sid1','cwd':'/x','startedAt':1,'status':'busy','name':'Asks','entrypoint':'cli'})
w('/.claude/sessions/2.json',{'pid':1,'sessionId':'stale','cwd':'/stale','startedAt':1,'status':'busy'})
w(S+'.jsonl',use('q','AskUserQuestion'),{'type':'attachment'})
w(S+'/subagents/agent-running.jsonl',use('a','Edit',file_path='/x/y.php'))
w(S+'/subagents/agent-done.jsonl',use('a','Bash')); w(S+'/subagents/agent-done.meta.json',{'finished':True})
w(S+'/subagents/workflows/wf_1/agent-wfdone.jsonl',end)
w(S+'/subagents/workflows/wf_1/agent-wf.jsonl',use('a','Read',file_path='/x/z.js'),res('a')); w(S+'/subagents/workflows/wf_1/agent-wf.meta.json',{'agentType':'qa','description':'Check z'})
w('/.codex/sessions/2026/12/28/r.jsonl',{'type':'session_meta','payload':{'id':'cx','cwd':'/cx'}},{'type':'response_item','payload':{'type':'function_call','name':'exec_command'}},{'type':'event_msg','payload':{'type':'token_count'}})
# Steps, a failed step and a passed test run
S='/.claude/projects/-x/'
def session(n,sid,*r):
    w(f'/.claude/sessions/{n}.json',{'pid':pid,'sessionId':sid,'cwd':'/x','startedAt':1,'status':'busy','name':sid,'entrypoint':'cli'}); w(S+sid+'.jsonl',*r)
session(3,'passes',use('a','Edit',file_path='/x/a.js'),res('a'),use('b','Bash',command='npm test',description='Run tests'),res('b','12 passed, 0 failed'),use('c','Read',file_path='/x/c.js'))
session(4,'hides-failure',use('b','Bash',command='npm test | tail -3',description='Run tests'),res('b','2 failed, 10 passed'),use('c','Read',file_path='/x/c.js'))
session(5,'fails',use('a','Bash',command='npm test'),res('a','ok'),use('b','Bash',command='ls nope'),res('b','Exit code 1',True))
session(6,'declined',use('b','Bash',command='rm x'),res('b',"The user doesn't want to proceed with this tool use.",True))
# A changed format: the process is alive but the file has no session
w('/.claude/sessions/7.json',{'pid':pid,'session':{'id':'new'}}); os.utime(H+'/.claude/sessions/7.json',(1.7e9,1.7e9))
# Codex as the desktop app writes it: a main session, a helper, and its own safety check, which is left out
C='/.codex/sessions/2026/12/28/'
meta=lambda i,**k:{'type':'session_meta','payload':{'id':i,'cwd':'/cx',**k}}
ev=lambda t,**k:{'type':'event_msg','payload':{'type':t,'turn_id':'t',**k}}
ran=lambda i,c,code:ev('item_completed',item={'type':'CommandExecution','id':i,'command':c,'exit_code':code,'aggregated_output':''})
w(C+'app.jsonl',meta('cx-app',source='vscode'),ev('task_started',started_at=1000),{'type':'response_item','payload':{'type':'function_call','name':'js','namespace':'mcp__cua_repl'}},{'type':'response_item','payload':{'type':'custom_tool_call','name':'exec'}},ran('i1',['cargo','test'],0))
w(C+'helper.jsonl',meta('cx-help',source={'subagent':'review'},parent_thread_id='cx-app'),ev('task_started',started_at=1000))
w(C+'guard.jsonl',meta('cx-guard',source={'subagent':{'other':'guardian'}},parent_thread_id='cx-app'),ev('task_started',started_at=1000))
w(C+'done.jsonl',meta('cx-done',source='cli'),ev('task_started',started_at=1000),ran('i2','ls nope',1),ev('task_complete',started_at=1000,completed_at=2000))
