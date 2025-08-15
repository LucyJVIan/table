import { NextResponse } from 'next/server';
import employeesData from '../../../data/employees.json';

export async function GET() {
  try {
    // Имитируем задержку сети
    await new Promise(resolve => setTimeout(resolve, 50 + Math.random() * 100));
    
    return NextResponse.json({
      departments: employeesData.departments,
      positions: employeesData.positions,
      managers: employeesData.managers,
      locations: employeesData.locations
    });
    
  } catch (error) {
    console.error('Error fetching reference data:', error);
    return NextResponse.json(
      { error: 'Ошибка при получении справочных данных' },
      { status: 500 }
    );
  }
}
