import assert from 'node:assert/strict';
import {
  computeBmi,
  evaluateBmiStandard,
  evaluatePerformanceMetric,
  parsePrimaryGrade,
  PRIMARY_BMI_STANDARDS,
  PRIMARY_VITAL_CAPACITY_STANDARDS,
  PRIMARY_RUN_50M_STANDARDS,
  PRIMARY_ROPE_SKIP_STANDARDS,
  PRIMARY_SIT_AND_REACH_STANDARDS,
} from './physicalHealthStandards.ts';

// 1. BMI 精确计算（体重 kg ÷ 身高 m²，保留 1 位小数）
assert.equal(computeBmi('125.0', '25.0'), 16.0);
assert.equal(computeBmi('130.0', '35.5'), 21.0);
assert.equal(computeBmi('', '25'), null);

// 2. 小学一年级男女生 BMI 国家标准边界（教育部《国家学生体质健康标准（2014年修订）》）
assert.deepEqual(PRIMARY_BMI_STANDARDS.male[1], { normalMin: 13.5, normalMax: 18.1, overweightMax: 21.0 });
assert.deepEqual(PRIMARY_BMI_STANDARDS.female[1], { normalMin: 13.3, normalMax: 17.3, overweightMax: 20.2 });

assert.equal(evaluateBmiStandard(13.4, 1, 'male').statusLabel, '低体重');
assert.equal(evaluateBmiStandard(13.5, 1, 'male').statusLabel, '正常');
assert.equal(evaluateBmiStandard(18.1, 1, 'male').statusLabel, '正常');
assert.equal(evaluateBmiStandard(18.2, 1, 'male').statusLabel, '超重');
assert.equal(evaluateBmiStandard(21.1, 1, 'male').statusLabel, '肥胖');

assert.equal(evaluateBmiStandard(17.3, 1, 'female').statusLabel, '正常');
assert.equal(evaluateBmiStandard(17.4, 1, 'female').statusLabel, '超重');
assert.equal(evaluateBmiStandard(20.3, 1, 'female').statusLabel, '肥胖');

// 3. 肺活量国家标准（一年级男 700/1300/1500/1700；六年级女 1200/2100/2300/2500）
assert.deepEqual(PRIMARY_VITAL_CAPACITY_STANDARDS.male[1], { pass: 700, good: 1300, excellent: 1500, perfect: 1700 });
assert.deepEqual(PRIMARY_VITAL_CAPACITY_STANDARDS.female[6], { pass: 1200, good: 2100, excellent: 2300, perfect: 2500 });
assert.equal(evaluatePerformanceMetric('vitalCapacity', '1520', 1, 'male').statusLabel, '优秀');
assert.ok(evaluatePerformanceMetric('vitalCapacity', '1520', 1, 'male').advice.includes('心肺耐力出色'));
assert.equal(evaluatePerformanceMetric('vitalCapacity', '1410', 1, 'male').statusLabel, '良好');
assert.ok(evaluatePerformanceMetric('vitalCapacity', '1410', 1, 'male').advice.includes('稳步冲刺优秀'));
assert.equal(evaluatePerformanceMetric('vitalCapacity', '850', 1, 'male').statusLabel, '及格');
assert.equal(evaluatePerformanceMetric('vitalCapacity', '650', 1, 'male').statusLabel, '待提高');

// 4. 50米跑（越小越好：一年级女 ≤11.2 优秀，≤11.8 良好，≤13.8 及格）
assert.deepEqual(PRIMARY_RUN_50M_STANDARDS.female[1], { pass: 13.8, good: 11.8, excellent: 11.2, perfect: 11.0 });
assert.equal(evaluatePerformanceMetric('run50m', '11.0', 1, 'female').statusLabel, '优秀');
assert.equal(evaluatePerformanceMetric('run50m', '11.5', 1, 'female').statusLabel, '良好');
assert.equal(evaluatePerformanceMetric('run50m', '13.0', 1, 'female').statusLabel, '及格');
assert.equal(evaluatePerformanceMetric('run50m', '14.2', 1, 'female').statusLabel, '待提高');

// 5. 1分钟跳绳 & 坐位体前屈（含负值及格线校验）
assert.deepEqual(PRIMARY_ROPE_SKIP_STANDARDS.male[3], { pass: 34, good: 104, excellent: 116, perfect: 126 });
assert.deepEqual(PRIMARY_SIT_AND_REACH_STANDARDS.male[6], { pass: -4.0, good: 9.0, excellent: 14.0, perfect: 16.6 });
assert.deepEqual(PRIMARY_SIT_AND_REACH_STANDARDS.female[1], { pass: 2.4, good: 13.4, excellent: 16.0, perfect: 18.6 });
assert.equal(evaluatePerformanceMetric('sitAndReach', '-1.5', 6, 'male').statusLabel, '及格');

// 6. 年级解析
assert.equal(parsePrimaryGrade('三年级'), 3);
assert.equal(parsePrimaryGrade('六年级2班'), 6);
assert.equal(parsePrimaryGrade(undefined), 1);

console.log('✅ 国家学生体质健康标准（2014年修订）小学1-6年级评定引擎测试通过');
