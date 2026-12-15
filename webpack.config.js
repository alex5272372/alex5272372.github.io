import path from 'node:path'
import autoprefixer from 'autoprefixer'
import ejs from 'ejs'
import HtmlWebpackPlugin from 'html-webpack-plugin'
import templateData, { datasets } from './src/templateData.js'
import { languages } from './src/js/common.js'
import { pagePath } from './src/translations.js'

const localizedPages = Object.keys(languages)

export default {
  mode: 'development',
  entry: './src/js/main.js',
  output: {
    filename: 'main.js',
    path: path.resolve(process.cwd(), 'dist')
  },
  devServer: {
    static: path.resolve(process.cwd(), 'dist'),
    port: 8080,
    hot: true
  },
  plugins: [
    ...localizedPages.map(language => new HtmlWebpackPlugin({
      filename: pagePath('index', language),
      template: `./src/index.ejs?${new URLSearchParams({ language, dataset: 'portfolio' })}`
    })),
    ...Object.entries(datasets).flatMap(([datasetName, dataset]) =>
      localizedPages.map(language => new HtmlWebpackPlugin({
        filename: pagePath(datasetName, language),
        template: `./src/templates/${dataset.template}.ejs?${new URLSearchParams({
          language,
          dataset: datasetName
        })}`
      }))
    ),
    new HtmlWebpackPlugin({
      filename: 'data-editor.html',
      template: './src/templates/data-editor.ejs?language=en&dataset=portfolio'
    }),
    new HtmlWebpackPlugin({
      filename: 'dataset-editor.html',
      template: './src/templates/dataset-editor.ejs?language=en&dataset=portfolio'
    })
  ],
  module: {
    rules: [
      {
        test: /\.(scss)$/,
        use: [
          {
            // Adds CSS to the DOM by injecting a `<style>` tag
            loader: 'style-loader'
          },
          {
            // Interprets `@import` and `url()` like `import/require()` and will resolve them
            loader: 'css-loader'
          },
          {
            // Loader for webpack to process CSS with PostCSS
            loader: 'postcss-loader',
            options: { postcssOptions: { plugins: () => [autoprefixer] }}
          },
          {
            // Loads a SASS/SCSS file and compiles it to CSS
            loader: 'sass-loader',
            options: { sassOptions: { quietDeps: true } }
          }
        ]
      },
      {
        test: /\.(ejs|html)$/i,
        loader: 'html-loader',
        options: {
          preprocessor: (content, loaderContext) => {
            const parameters = new URLSearchParams(loaderContext.resourceQuery.slice(1))
            return ejs.render(content, templateData(parameters.get('language'), parameters.get('dataset')), {
              filename: loaderContext.resourcePath
            })
          },
          sources: { list: ['...'] }
        }
      },
      {
        test: /\.(png|jpg|svg)$/i,
        type: 'asset/resource',
        generator: { filename: 'img/[name]-[hash][ext]' }
      },
      {
        test: /\.(woff2?|otf)$/i,
        type: 'asset/resource',
        generator: { filename: '[name]-[hash][ext]' }
      },
    ]
  }
}
