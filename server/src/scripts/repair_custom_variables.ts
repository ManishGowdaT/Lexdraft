import { prisma } from '../lib/prisma';

async function main() {
  console.log('Repairing custom variables...');

  // 1. Repair tpl_house_rental variables
  const tv1 = await prisma.templateVariable.updateMany({
    where: {
      templateId: 'tpl_house_rental',
      key: 'Painting_Deduction_Cap'
    },
    data: {
      clause: '<p>Any painting cost deduction at the end of the tenancy shall be capped at <strong>₹{{Painting_Deduction_Cap}}</strong>.</p>',
      insertionStrategy: 'SECTION_ANCHOR',
      insertionTarget: '2. TERM AND RENT'
    }
  });
  console.log(`Updated Painting_Deduction_Cap TemplateVariable count: ${tv1.count}`);

  const tv2 = await prisma.templateVariable.updateMany({
    where: {
      templateId: 'tpl_house_rental',
      key: 'Commercial_Usage_Prohibition'
    },
    data: {
      clause: '<p>Commercial usage and subletting are <strong>{{Commercial_Usage_Prohibition}}</strong>.</p>',
      insertionStrategy: 'END_OF_DOCUMENT',
      insertionTarget: 'END_OF_DOCUMENT'
    }
  });
  console.log(`Updated Commercial_Usage_Prohibition TemplateVariable count: ${tv2.count}`);

  // 2. Repair tpl_house_rental template versions snapshots
  const versions = await prisma.templateVersion.findMany({
    where: { templateId: 'tpl_house_rental' }
  });

  for (const v of versions) {
    if (v.variablesSnapshot && Array.isArray(v.variablesSnapshot)) {
      const vars = v.variablesSnapshot as any[];
      let updated = false;

      const newVars = vars.map((item: any) => {
        if (item.key === 'Painting_Deduction_Cap') {
          updated = true;
          return {
            ...item,
            clause: '<p>Any painting cost deduction at the end of the tenancy shall be capped at <strong>₹{{Painting_Deduction_Cap}}</strong>.</p>',
            insertionStrategy: 'SECTION_ANCHOR',
            insertionTarget: '2. TERM AND RENT'
          };
        }
        if (item.key === 'Commercial_Usage_Prohibition') {
          updated = true;
          return {
            ...item,
            clause: '<p>Commercial usage and subletting are <strong>{{Commercial_Usage_Prohibition}}</strong>.</p>',
            insertionStrategy: 'END_OF_DOCUMENT',
            insertionTarget: 'END_OF_DOCUMENT'
          };
        }
        return item;
      });

      if (updated) {
        await prisma.templateVersion.update({
          where: { id: v.id },
          data: { variablesSnapshot: newVars as any }
        });
        console.log(`Updated snapshot for version ${v.version}`);
      }
    }
  }

  console.log('Database repair completed successfully.');
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
