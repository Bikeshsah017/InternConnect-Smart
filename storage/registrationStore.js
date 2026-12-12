const { randomUUID } = require('node:crypto');
const records = [];
function add(values) {
  if (
    records.some(
      (record) => record.email.toLowerCase() === values.email.toLowerCase(),
    )
  )
    return null;
  const record = {
    ...values,
    hours: Number(values.hours),
    id: randomUUID(),
    publicId: 'IC-' + String(records.length + 1).padStart(5, '0'),
    createdAt: new Date().toISOString(),
  };
  records.push(record);
  return record;
}
module.exports = {
  add,
  find: (id) => records.find((record) => record.id === id),
  latestFirst: () => records.slice().reverse(),
};
