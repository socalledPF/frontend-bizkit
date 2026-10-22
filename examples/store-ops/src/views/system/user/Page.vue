<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  BizButton,
  BizCrudPage,
  BizPermission,
  BizStatusSwitch,
  type CrudPermissions
} from '@bizkit/vue'
import { kit, request } from '@/bizkit'
import { userApi } from './api'
import { userSchema, type User } from './schema'

const permissions: CrudPermissions = {
  create: 'system:user:add',
  update: 'system:user:edit',
  remove: 'system:user:remove',
  export: 'system:user:export',
  import: 'system:user:import'
}

// RuoYi's list toggles an account in place: BizStatusSwitch confirms, saves and goes back if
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
  <BizCrudPage
    :schema="userSchema"
    :api="userApi"
    entity="用户"
    row-key="userId"
    title-prop="userName"
    :permissions="permissions"
    :actions-width="230"
    :import-options="{ accept: '.csv', title: '导入用户', maxSize: 2 }"
  >
    <template #cell-status="{ row, update }">
      <BizStatusSwitch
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
      <BizPermission permission="system:user:resetPwd">
        <BizButton
          v-if="!row.admin"
          variant="text"
          type="primary"
          size="small"
          @click="resetPassword(row as User)"
        >
          重置密码
        </BizButton>
      </BizPermission>
    </template>
  </BizCrudPage>
</template>
