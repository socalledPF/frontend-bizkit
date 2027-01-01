<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  HsButton,
  HsCrudPage,
  HsPermission,
  HsStatusSwitch,
  type CrudPermissions,
  type CrudRowAction
} from '@hotshoe/vue'
import { kit, request } from '@/hotshoe'
import { userApi } from './api'
import { userSchema, type User } from './schema'

const permissions: CrudPermissions = {
  create: 'system:user:add',
  update: 'system:user:edit',
  remove: 'system:user:remove',
  export: 'system:user:export',
  import: 'system:user:import'
}

// The backend refuses to change or delete the super administrator.
const rowActions = (row: User, action: CrudRowAction) => action === 'view' || !row.admin

// RuoYi's list toggles an account in place: HsStatusSwitch confirms, saves and goes back if
// the backend refuses; `update` writes the saved status into the row the edit dialog opens.
const changeStatus = (row: User) => (status: unknown) =>
  request.put('/system/user/changeStatus', { userId: row.userId, status })

async function resetPassword(row: User) {
  try {
    const { value } = await ElMessageBox.prompt(`请输入“${row.userName}”的新密码`, '重置密码', {
      inputType: 'password',
      inputPattern: /^[^<>"'|\\]{5,20}$/,
      inputErrorMessage: '用户密码长度必须介于 5 和 20 之间，且不能包含非法字符'
    })
    await request.put('/system/user/resetPwd', { userId: row.userId, password: value })
    ElMessage.success(`修改成功，新密码是：${value}`)
  } catch {
    // Cancelled, or reported by the request layer.
  }
}
</script>

<template>
  <HsCrudPage
    :schema="userSchema"
    :api="userApi"
    entity="用户"
    row-key="userId"
    title-prop="userName"
    :permissions="permissions"
    :row-actions="rowActions"
    :actions-width="230"
    :import-options="{
      accept: '.csv',
      title: '导入用户',
      maxSize: 2,
      tooltip: '账号已存在的行会报错，打开下面的开关才会更新',
      updateLabel: '更新已有用户的资料'
    }"
  >
    <template #cell-status="{ row, update }">
      <HsStatusSwitch
        :model-value="row.status"
        active-value="0"
        inactive-value="1"
        :label="`${row.userName} 账号启用`"
        :name="String(row.userName)"
        entity="用户"
        :disabled="Boolean(row.admin) || !kit.can('system:user:edit')"
        :request="changeStatus(row as User)"
        @change="update({ status: $event })"
      />
    </template>
    <template #actions="{ row }">
      <HsPermission permission="system:user:resetPwd">
        <HsButton
          v-if="!row.admin"
          variant="text"
          type="primary"
          size="small"
          @click="resetPassword(row as User)"
        >
          重置密码
        </HsButton>
      </HsPermission>
    </template>
  </HsCrudPage>
</template>
