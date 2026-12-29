# Makes a pretend home folder: python3 scanner-fixture.py <folder> <pid of a running Claude Code>
import json,sys
H,pid=sys.argv[1],int(sys.argv[2])
def w(p,*r):
    with open(H+p,'w') as f: f.write('\n'.join(map(json.dumps,r))+'\n')
S='/.claude/projects/-x/sid1'
use=lambda i,n,**k:{'type':'assistant','message':{'stop_reason':'tool_use','content':[{'type':'tool_use','id':i,'name':n,'input':k}]}}
res=lambda i:{'type':'user','message':{'content':[{'type':'tool_result','tool_use_id':i}]}}
end={'type':'assistant','message':{'stop_reason':'end_turn','content':[{'type':'text','text':'x'}]}}
w('/.claude/sessions/1.json',{'pid':pid,'sessionId':'sid1','cwd':'/x','startedAt':1,'status':'busy','name':'Asks','entrypoint':'cli'})
w('/.claude/sessions/2.json',{'pid':1,'sessionId':'stale','cwd':'/stale','startedAt':1,'status':'busy'})
w(S+'.jsonl',use('q','AskUserQuestion'),{'type':'attachment'})
w(S+'/subagents/agent-running.jsonl',use('a','Edit',file_path='/x/y.php'))
w(S+'/subagents/agent-done.jsonl',use('a','Bash')); w(S+'/subagents/agent-done.meta.json',{'finished':True})
w(S+'/subagents/workflows/wf_1/agent-wfdone.jsonl',end)
w(S+'/subagents/workflows/wf_1/agent-wf.jsonl',use('a','Read',file_path='/x/z.js'),res('a')); w(S+'/subagents/workflows/wf_1/agent-wf.meta.json',{'agentType':'qa','description':'Check z'})
w('/.codex/sessions/2026/12/28/r.jsonl',{'type':'session_meta','payload':{'id':'cx','cwd':'/cx'}},{'type':'response_item','payload':{'type':'function_call','name':'exec_command'}},{'type':'event_msg','payload':{'type':'token_count'}})
