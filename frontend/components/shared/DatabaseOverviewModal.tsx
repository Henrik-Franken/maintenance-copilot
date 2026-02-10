'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from '@/hooks/useTranslation';

type ColumnInfo = {
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
};

type TableInfo = {
  tableName: string;
  rowCount: number;
  columns: ColumnInfo[];
  sampleRows?: unknown[];
};

type DatabaseOverview = {
  tables: TableInfo[];
};

export default function DatabaseOverviewModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [data, setData] = useState<DatabaseOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedTables, setExpandedTables] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (isOpen && !data) {
      loadData();
    }
  }, [isOpen]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/db/overview');
      if (!res.ok) {
        throw new Error('Failed to load database overview');
      }
      const overview = await res.json();
      setData(overview);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const toggleTable = (tableName: string) => {
    const newExpanded = new Set(expandedTables);
    if (newExpanded.has(tableName)) {
      newExpanded.delete(tableName);
    } else {
      newExpanded.add(tableName);
    }
    setExpandedTables(newExpanded);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg shadow-xl max-w-6xl w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-black">Database Overview</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl font-bold"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading && (
            <div className="text-center py-8">
              <p className="text-gray-600">Loading database overview...</p>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
              <p className="text-red-800">{error}</p>
            </div>
          )}

          {data && (
            <div className="space-y-4">
              <div className="mb-4">
                <p className="text-sm text-gray-600">
                  Total Tables: <span className="font-semibold">{data.tables.length}</span>
                </p>
                <p className="text-sm text-gray-600">
                  Total Rows:{' '}
                  <span className="font-semibold">
                    {data.tables.reduce((sum, t) => sum + t.rowCount, 0).toLocaleString()}
                  </span>
                </p>
              </div>

              {data.tables.map((table) => (
                <div
                  key={table.tableName}
                  className="border border-gray-200 rounded-lg overflow-hidden"
                >
                  {/* Table Header */}
                  <button
                    onClick={() => toggleTable(table.tableName)}
                    className="w-full flex items-center justify-between p-4 bg-gray-50 hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-semibold text-black">
                        {table.tableName}
                      </span>
                      <span className="text-sm text-gray-600">
                        ({table.rowCount.toLocaleString()} rows)
                      </span>
                      <span className="text-sm text-gray-500">
                        ({table.columns.length} columns)
                      </span>
                    </div>
                    <span className="text-gray-500">
                      {expandedTables.has(table.tableName) ? '▼' : '▶'}
                    </span>
                  </button>

                  {/* Table Details */}
                  {expandedTables.has(table.tableName) && (
                    <div className="p-4 bg-white border-t border-gray-200">
                      {/* Columns */}
                      <div className="mb-4">
                        <h3 className="text-sm font-semibold text-gray-700 mb-2">
                          Columns:
                        </h3>
                        <div className="overflow-x-auto">
                          <table className="min-w-full text-sm">
                            <thead>
                              <tr className="bg-gray-50">
                                <th className="px-3 py-2 text-left font-semibold text-gray-700">
                                  Name
                                </th>
                                <th className="px-3 py-2 text-left font-semibold text-gray-700">
                                  Type
                                </th>
                                <th className="px-3 py-2 text-left font-semibold text-gray-700">
                                  Nullable
                                </th>
                                <th className="px-3 py-2 text-left font-semibold text-gray-700">
                                  Default
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {table.columns.map((col, idx) => (
                                <tr
                                  key={col.column_name}
                                  className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}
                                >
                                  <td className="px-3 py-2 font-mono text-gray-900">
                                    {col.column_name}
                                  </td>
                                  <td className="px-3 py-2 text-gray-700">
                                    {col.data_type}
                                  </td>
                                  <td className="px-3 py-2 text-gray-700">
                                    {col.is_nullable === 'YES' ? (
                                      <span className="text-green-600">Yes</span>
                                    ) : (
                                      <span className="text-red-600">No</span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2 text-gray-600 font-mono text-xs">
                                    {col.column_default || '-'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Sample Data */}
                      {table.sampleRows && table.sampleRows.length > 0 && (
                        <div>
                          <h3 className="text-sm font-semibold text-gray-700 mb-2">
                            Sample Data (first {table.sampleRows.length} rows):
                          </h3>
                          <div className="overflow-x-auto border border-gray-200 rounded">
                            <table className="min-w-full text-xs">
                              <thead>
                                <tr className="bg-gray-50">
                                  {Object.keys(table.sampleRows[0] as object).map((key) => (
                                    <th
                                      key={key}
                                      className="px-2 py-1 text-left font-semibold text-gray-700"
                                    >
                                      {key}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {table.sampleRows.map((row, idx) => (
                                  <tr
                                    key={idx}
                                    className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}
                                  >
                                    {Object.values(row as object).map((value, colIdx) => (
                                      <td
                                        key={colIdx}
                                        className="px-2 py-1 text-gray-700 font-mono"
                                      >
                                        {value === null ? (
                                          <span className="text-gray-400 italic">null</span>
                                        ) : typeof value === 'object' ? (
                                          JSON.stringify(value)
                                        ) : (
                                          String(value)
                                        )}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end p-4 border-t border-gray-200">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-primary text-text-inverse font-medium rounded-lg hover:bg-primary-hover"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

