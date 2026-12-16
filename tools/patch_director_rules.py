import json,sys,copy
from pathlib import Path
source=Path(sys.argv[1] if len(sys.argv)>1 else 'base-rules.json'); out=Path(sys.argv[2] if len(sys.argv)>2 else 'firebase_commercial_technical_director.json')
doc=json.loads(source.read_text()); r=doc['rules']; role='commercial_technical_director'; modules=['dashboard','employees','attendance','payroll','appraisal']; admin="auth != null && auth.uid === 'iwiAJHISsqaMAVtT3NG3SNqaQ7m2'"
a="root.child('portal_access').child(auth.uid)"
active=f"(auth != null && {a}.child('role').val() === '{role}' && {a}.child('code').val() === '2' && {a}.child('status').val() === 'Active')"
def read(module):return f"({active} && {a}.child('permissions/{module}/view').val() === true)"
def addread(node,condition):
 previous=node.get('.read',False)
 if previous is True or previous=='true': raise ValueError('Unexpected public read in '+str(node)[:100])
 node['.read']=f"({previous}) || {condition}" if previous not in (False,'false',None) else condition
def enforce_preset(row):
 # Parent validation covers omitted or deleted required view flags; child validators reject extraneous flags.
 permitted=' || '.join(f"$module === '{m}'" for m in modules)
 required=' && '.join(f"newData.child('permissions/{m}/view').val() === true" for m in modules)
 row['.validate']+=f" && (newData.child('role').val() !== '{role}' || ({required}))"
 perm=row.setdefault('permissions',{})
 mod=perm.setdefault('$module',{})
 action=mod.setdefault('$action',{})
 strict=f"(newData.parent().parent().parent().child('role').val() !== '{role}' || (($action === 'view') && ({permitted}) && newData.val() === true))"
 prev=action.get('.validate',True)
 action['.validate']=f"({prev if isinstance(prev,str) else str(prev).lower()}) && {strict}"
 # Require legal module names at their parent as well (including scalar modules).
 strict_module=f"(newData.parent().parent().child('role').val() !== '{role}' || (({permitted}) && newData.hasChildren(['view'])))"
 prev=mod.get('.validate',True)
 mod['.validate']=f"({prev if isinstance(prev,str) else str(prev).lower()}) && {strict_module}"

invite=r['portal_activation']['$code']; access=r['portal_access']['$uid']
old="newData.child('role').val() === 'staff'"
assert old in invite['.validate']
invite['.validate']=invite['.validate'].replace(old,f"({old} || ($code === '2' && newData.child('role').val() === '{role}'))",1)
role_read=invite['permissions']['.read']
invite.setdefault('role',{})['.read']=role_read
enforce_preset(invite)
old="(newData.child('role').val() === 'staff' || newData.child('role').val() === 'security')"
assert old in access['.validate']
access['.validate']=access['.validate'].replace(old,old[:-1]+f" || (newData.child('code').val() === '2' && newData.child('role').val() === '{role}'))",1)
enforce_preset(access)
# Fixed, read-only role, no blanket staff/admin inheritance. Existing write rules unchanged.
for key,module in [('employees_v2','employees'),('employee_field_definitions','employees'),('payroll_published','payroll'),('appraisal_monthly','appraisal'),('appraisal_manager_submissions','appraisal')]:
 addread(r[key],read(module))
# Restore only absent roots from the tested canonical merged rules. Never overwrite
# a live export's existing attendance or disciplinary rules.
canonical = Path(__file__).resolve().parent.parent / 'firebase_commercial_technical_director.json'
if not canonical.exists(): canonical = Path(__file__).resolve().parent / 'firebase_commercial_technical_director.json'
if not canonical.exists() and any(k not in r for k in ('manager_attendance_results','disciplinary_incidents')):
 raise FileNotFoundError('Canonical merged rules required to restore missing historical roots')
if any(k not in r for k in ('manager_attendance_results','disciplinary_incidents')):
 historical=json.loads(canonical.read_text())['rules']
 for key in ('manager_attendance_results','disciplinary_incidents'):
  if key not in r:
   r[key]=copy.deepcopy(historical[key])
   if key=='manager_attendance_results': r[key].pop('.read',None)
addread(r['manager_attendance_results'],read('attendance'))
# Snapshot of all original paths outside explicitly touched nodes is preserved.
out.write_text(json.dumps(doc,ensure_ascii=False,indent=2)+'\n')
