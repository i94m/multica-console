const translations: Record<string, string> = {
  // Permission labels
  "概览": "Overview",
  "排行榜": "Rankings",
  "用量": "Usage",
  "工作区": "Workspaces",
  "用户": "Users",
  "Agent": "Agent",
  "Skill": "Skill",
  "运行时": "Runtimes",
  "账号管理": "Account management",
  "删除已归档 Agent": "Delete archived agents",

  // Roles
  "超级管理员": "Super admin",
  "普通用户": "Regular user",

  // Permission summaries
  "全部页面权限 + 账号管理": "All page permissions + Account management",
  "未分配页面权限": "No page permissions assigned",
  "超级管理员默认拥有全部页面权限和「账号管理」权限，无需单独勾选。":
    "Super admins have all page permissions plus Account management by default; no need to select them.",

  // Account dialog
  "编辑账号 · {username}": "Edit account · {username}",
  "新建账号": "New account",
  "调整该账号的角色与可访问的页面权限，保存后立即生效。":
    "Change this account's role and accessible page permissions. Changes take effect immediately after saving.",
  "创建一个控制台登录账号，并分配角色与页面权限。":
    "Create a console login account and assign its role and page permissions.",
  "用户名": "Username",
  "例如 zhangsan": "e.g. zhangsan",
  "初始密码（至少 8 位）": "Initial password (at least 8 characters)",
  "请输入至少 8 位密码": "Enter a password of at least 8 characters",
  "角色": "Role",
  "不能修改当前登录账号的角色。": "You cannot change the role of the currently signed-in account.",
  "页面与操作权限": "Page and action permissions",
  "保存中...": "Saving...",
  "保存": "Save",
  "创建": "Create",
  "账号已更新": "Account updated",
  "更新失败": "Failed to update",
  "请输入用户名": "Please enter a username",
  "密码至少 8 位": "Password must be at least 8 characters",
  "账号已创建": "Account created",
  "创建失败": "Failed to create",

  // Reset password dialog
  "重置密码": "Reset password",
  "为账号 {username} 设置新密码，重置后该账号的所有登录会话会立即失效。":
    "Set a new password for account {username}. All active sessions for this account will be invalidated immediately after reset.",
  "新密码（至少 8 位）": "New password (at least 8 characters)",
  "请输入至少 8 位的新密码": "Enter a new password of at least 8 characters",
  "已重置 {username} 的密码，该账号需重新登录":
    "Password reset for {username}. This account must sign in again.",
  "重置密码失败": "Failed to reset password",

  // Page header & ribbon
  "{count} 个账号": "{count} accounts",
  "管理控制台登录账号、角色与每个页面的访问权限。":
    "Manage console login accounts, roles, and access permissions for each page.",
  "控制台账号": "Console accounts",
  "包含超级管理员与普通用户": "Includes super admins and regular users",
  "拥有全部页面权限及账号管理能力": "Has all page permissions and account management access",
  "仅可访问被授权的页面": "Can only access authorized pages",
  "可分配页面": "Assignable pages",
  "按页面粒度控制访问": "Control access at page granularity",

  // Table
  "超级管理员可创建、编辑、重置密码或删除账号，普通账号的页面权限立即生效。":
    "Super admins can create, edit, reset passwords for, or delete accounts. Page permissions for regular accounts take effect immediately.",
  "账号": "Account",
  "页面权限": "Page permissions",
  "最近登录": "Last login",
  "创建时间": "Created",
  "操作": "Actions",
  "（当前账号）": "(current account)",
  "从未登录": "Never signed in",
  "编辑": "Edit",
  "不能删除当前登录账号": "Cannot delete the currently signed-in account",
  "删除": "Delete",
  "暂无账号": "No accounts yet",
  "已删除账号 {username}": "Deleted account {username}",
  "删除失败": "Failed to delete",
  "取消": "Cancel",

  // Notes & footer
  "说明": "Notes",
  "超级管理员拥有全部页面权限，并且是唯一可以进入「账号管理」、管理其他账号的角色。":
    "Super admins have all page permissions and are the only role that can access Account management and manage other accounts.",
  "普通用户只能看到并访问被勾选的页面，前端导航和后端接口都会按权限拦截。":
    "Regular users can only see and access selected pages; both frontend navigation and backend APIs enforce these permissions.",
  "系统至少保留一个超级管理员，且不能删除或降级当前登录账号，避免将自己锁在门外。":
    "At least one super admin must remain, and the currently signed-in account cannot be deleted or demoted, to avoid locking yourself out.",
  "ATLAS / ACCESS · 账号管理": "ATLAS / ACCESS · Account management",

  // Delete confirmation
  "确认删除账号 {username}？": "Delete account {username}?",
  "删除后该账号将无法登录控制台，其所有登录会话会立即失效，此操作不可恢复。":
    "After deletion, this account will no longer be able to sign in to the console, and all active sessions will be invalidated immediately. This action cannot be undone.",
  " 该账号是超级管理员，请确认仍有其他超级管理员。":
    " This is a super admin account; make sure another super admin remains.",
  "删除中...": "Deleting...",
  "删除账号": "Delete account",
};

export default translations;
