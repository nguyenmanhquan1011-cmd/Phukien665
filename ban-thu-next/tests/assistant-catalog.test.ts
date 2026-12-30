import test from 'node:test'
import assert from 'node:assert/strict'
import { catalogIntent } from '../lib/assistant-catalog.ts'
test('nhóm danh mục và từ đồng nghĩa',()=>{
  assert.deepEqual(catalogIntent('sạc dự phòng')?.categories,['Sạc dự phòng'])
  assert.deepEqual(catalogIntent('cho xem tất cả pin dự phòng')?.categories,['Sạc dự phòng'])
  assert.deepEqual(catalogIntent('cóc sạc')?.categories,['Củ sạc'])
  assert.deepEqual(catalogIntent('bộ sạc')?.categories,['Bộ sạc','Bộ sạc GaN'])
  assert.deepEqual(catalogIntent('dây sạc')?.categories,['Cáp sạc'])
  assert.deepEqual(catalogIntent('tất cả sản phẩm')?.categories,null)
  assert.deepEqual(catalogIntent('xem tất cả',['sạc dự phòng'])?.categories,['Sạc dự phòng'])
  assert.equal(catalogIntent('so sánh Lensmate và AirFan Pro'),null)
  assert.equal(catalogIntent('sạc dự phòng 10000mAh có mang lên máy bay không'),null)
})
