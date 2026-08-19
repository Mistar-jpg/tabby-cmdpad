import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// 自包含构建配置(tabby-webpack-config 未发布到 npm,无法依赖)。
// Tabby 运行时提供这些包,故外部化,不打包进 dist/index.js:
// 运行时由插件目录向上解析到 %APPDATA%\tabby\plugins\node_modules。
const EXTERNAL_PREFIXES = ['tabby-', '@angular/', '@ng-bootstrap/']
const EXTERNAL_EXACT = new Set(['rxjs'])

export default {
    mode: 'production',
    entry: './src/index.ts',
    target: 'web',
    output: {
        filename: 'index.js',
        path: path.resolve(__dirname, 'dist'),
        libraryTarget: 'commonjs2',
        clean: true,
    },
    module: {
        rules: [
            {
                test: /\.tsx?$/,
                exclude: /node_modules/,
                use: [{ loader: 'ts-loader' }],
            },
        ],
    },
    resolve: {
        extensions: ['.ts', '.tsx', '.js'],
    },
    externals: ({ request }, callback) => {
        if (!request) return callback()
        if (
            EXTERNAL_EXACT.has(request) ||
            request.startsWith('rxjs/') ||
            EXTERNAL_PREFIXES.some(p => request.startsWith(p))
        ) {
            return callback(null, 'commonjs ' + request)
        }
        callback()
    },
    devtool: 'source-map',
}
